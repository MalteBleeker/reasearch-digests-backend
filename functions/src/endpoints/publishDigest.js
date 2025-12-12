import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";

// Publish a digest (all cValues are copied to values) and set status to "Published"



export const publishDigest = v1.https.onCall(async (data, context) => {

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

    // Check userData if field verified is true
    //const userRef = admin.firestore().collection("users").doc(context.auth.uid);
    //const user = await userRef.get();
    //if (!user.data().verified) {
    //    throw new v1.https.HttpsError("permission-denied", "User is not verified.");
    //}
    // Copy the cValues to values
    await digestRef.update({
        title: digest.data().cTitle,
        authors: digest.data().cAuthors,
        content: digest.data().cContent,
        category: digest.data().cCategory,
        coverUrl: digest.data().cCoverUrl,
        methodText: digest.data().cMethodText,
        reference: digest.data().cReference,
        sourceUrl: digest.data().cSourceUrl,
        status: "Published",
        publishedDate: admin.firestore.FieldValue.serverTimestamp()
    });

    return true;
});
