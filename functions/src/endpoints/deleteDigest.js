import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";

// Delete a digest



export const deleteDigest = v1.https.onCall(async (data, context) => {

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

    // Delete the digest
    await digestRef.delete();

    return true;
});
