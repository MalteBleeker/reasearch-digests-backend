import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";
import fs from "fs/promises";
import fetch from "node-fetch";
import officeParser from "officeparser";
import path from "path";

// Create a summary of a PDF document
// Function to download file from URL



async function downloadFile(url, dest) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download file: ${response.statusText}`);
    }

    // Correctly handle binary data
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Ensure the directory exists
    const dir = path.dirname(dest);
    await fs.mkdir(dir, { recursive: true });

    // Console.log file size
    console.log("File size:", buffer.length);

    await fs.writeFile(dest, buffer);
    return dest;
}
// Function to extract text using officeParser

async function extractText(filePath) {
    try {
        const data = await officeParser.parseOfficeAsync(filePath);
        return data.toString();
    } catch (error) {
        throw new Error(`Failed to extract text: ${error.message}`);
    }
}

export const summarizeDocument = v1.https.onCall(async (data, context) => {

    if (!context.auth || !data.id) {
        throw new v1.https.HttpsError("unauthenticated", "The request is not authenticated.");
    }


    const { fileUrl } = data;

    if (!fileUrl) {
        throw new v1.https.HttpsError("invalid-argument", "The function must be called with 'fileUrl'.");
    }

    try {

        const fileExt = path.extname(new URL(fileUrl).pathname).toLowerCase();
        const supportedExtensions = ['.pdf', '.doc', '.docx'];

        if (!supportedExtensions.includes(fileExt)) {
            throw new v1.https.HttpsError("invalid-argument", "Unsupported file type. Only PDF and Word documents are allowed.");
        }

        const tempFilePath = path.join('/tmp', `uploaded${fileExt}`);

        // Download the file
        await downloadFile(fileUrl, tempFilePath);

        // Extract text from the file using officeParser
        const extractedText = await extractText(tempFilePath);

        if (!extractedText) {
            throw new v1.https.HttpsError("invalid-argument", "No text extracted from the document.");
        }



        // Summarize using OpenAI
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.OPENAI}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                max_tokens: 2000,
                messages: [
                    {
                        role: "user",
                        "content": "Do not provide any information about yourself. Please write a short version the following article for its non-academic <Target Group>. Start with a first sentence that directly illustrates what it is about (maybe a bit catchy as well, like in a good article). Don`t provide a title. Be concrete enough so all relevant information is contained - the article should be informative. It should be written to stand and not sound like a summary, but an article in itself, clearly containing all important details: < " + extractedText + "> Summary for <Target Group>:",
                    }
                ]
            })
        });

        const result = await response.json();
        const summary = result.choices[0].message.content;

        // Get the digest document
        const digestRef = admin.firestore().collection("digests").doc(data.id);
        const digest = await digestRef.get();

        // If user.id is not in the editors array, throw an error
        if (!digest.exists) {
            throw new v1.https.HttpsError("not-found", "Digest not found.");
        }

        if (!digest.data().editors.includes(context.auth.uid)) {
            throw new v1.https.HttpsError("permission-denied", "You do not have permission to edit this digest.");
        }


        // Write the summmaary to Firestore (field cContent)
        await digestRef.update({
            cContent: summary,
            lastModified: admin.firestore.FieldValue.serverTimestamp(),
        });

        if (response.ok) {
            return "Summary generated successfully.";
        } else {
            console.error("OpenAI Error:", result);
            throw new v1.https.HttpsError("internal", "Failed to generate summary.");
        }
    } catch (error) {
        console.error("Error processing PDF:", error);
        throw new v1.https.HttpsError("internal", "An error occurred while processing the PDF.");
    }
});
