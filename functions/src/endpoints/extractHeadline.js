import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";
import fetch from "node-fetch";
import FormData from "form-data";
import sharp from 'sharp';

// Function Extract Headline, Image Prompt (via Open AI) and have it generated via Stability AI
async function imageGeneration1(prompt) {
    const form = new FormData();
    form.append('prompt', prompt + "Important: Comic Style or Sketch Style. No complex images. Keep it simple and concrete.");
    form.append('output_format', 'jpeg');
    form.append('aspect_ratio', '3:2');
    form.append('style_preset', 'comic-book');
    form.append('model', 'sd3-large-turbo');

    try {
        const response = await fetch('https://api.stability.ai/v2beta/stable-image/generate/sd3', {
            method: 'POST',
            headers: {
                'accept': 'image/*',
                'Authorization': `Bearer ${process.env.STABILITY}`,
                ...form.getHeaders()
            },
            body: form
        });


        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.buffer();

        // Scale down and compress the image using sharp
        const resizedImage = await sharp(data)
            .resize({ width: 400 }) // Resize to a width of 800 pixels, maintaining aspect ratio
            .jpeg({ quality: 95 }) // Compress the image to 80% quality
            .toBuffer();

        // Save the image to cloud storage
        const bucket = admin.storage().bucket();
        const fileName = `images/${Date.now()}.jpeg`;
        const file = bucket.file(fileName);

        const upload = await file.save(resizedImage, {
            metadata: {
                contentType: 'image/jpeg'
            }
        });

        await file.makePublic();

        const url = `https://storage.googleapis.com/${bucket.name}/${fileName}`;

        return url;
    } catch (error) {
        console.error('Error generating image:', error);
        throw error;
    }
}


export const extractHeadline = v1.https.onCall(async (data, context) => {

    // check if authenticated
    if (!context.auth || !data.id) {
        throw new v1.https.HttpsError("unauthenticated", "The request is not authenticated.");
    }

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

    // If .ImagePrompt is already set, return it
    if (digest.data().cImagePrompt) {
        throw new v1.https.HttpsError("already-exists", "Image prompt already exists.");
    }


    // Get the content of the digest
    const content = digest.data().cContent;

    // Extract a prompt from the content
    const myHeaders = {
        "Authorization": `Bearer ${process.env.OPENAI}`,
        "Content-Type": "application/json",
  };

    const raw = JSON.stringify({
        "model": "gpt-4o-mini",
        "max_tokens": 100,
        "messages": [
            {
                "role": "user",
                "content": "Generate a prompt based on the following text to generate minimalistic images with an Image AI. Keep it mind that less is more and such an AI is limited in its capabilities to display complex things. So be concrete (no jargon): <" + content + "> Prompt:"
            }
        ]
    });

    const requestOptions = {
        method: "POST",
        headers: myHeaders,
        body: raw,
        redirect: "follow"
    };
    let prompt = "";
    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions?", requestOptions);
        prompt = await response.json();
        prompt = prompt.choices[0].message.content;
    }
    catch (error) {
        console.error(error);
    }

    // Generate a headline based on the content
    const rawHeadline = JSON.stringify({
        "model": "gpt-4o-mini",
        "max_tokens": 100,
        "messages": [
            {
                "role": "user",
                "content": "Generate a headline based on the following text: <" + content + "> Headline:"
            }
        ]
    });

    const requestOptionsHeadline = {
        method: "POST",
        headers: myHeaders,
        body: rawHeadline,
        redirect: "follow"
    };
    let headline = "";
    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions?", requestOptionsHeadline);
        headline = await response.json();
        // Remove quotes from the headline
        headline = headline.choices[0].message.content;

        headline = headline.replace(/["]+/g, '');

    }
    catch (error) {
        console.error(error);
    }

    // Generate Image with Stability AI
    const imageurl = await imageGeneration1(prompt);

    // Write the headline and prompt to Firestore
    await digestRef.update({
        cTitle: headline,
        cImagePrompt: prompt,
        thumbnailOptions: admin.firestore.FieldValue.arrayUnion(imageurl),
        cCoverUrl: imageurl,
        lastModified: admin.firestore.FieldValue.serverTimestamp(),
    });




    return { prompt: prompt, headline: headline, image: imageurl };

});
