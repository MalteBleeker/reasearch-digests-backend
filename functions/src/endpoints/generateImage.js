import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";
import FormData from "form-data";
import fetch from "node-fetch";
import sharp from "sharp";


// Generate Image
async function imageGeneration2(prompt) {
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



export const generateImage = v1.https.onCall(async (data, context) => {  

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

    // if imagesGenerated is 3, throw an error
    if (digest.data().imagesGenerated > 1) {
        throw new v1.https.HttpsError("already-exists", "Images already generated.");
    }

    // Generate Image with Stability AI
    const image = await imageGeneration2(data.prompt);

    // Write the image to Firestore
    await digestRef.update({
        thumbnailOptions: admin.firestore.FieldValue.arrayUnion(image),
        imagesGenerated: admin.firestore.FieldValue.increment(1),
    });

    return image;
});
