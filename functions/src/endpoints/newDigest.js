import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";

// Function "newDigest" should create a new document in Firestore collection "digests" and return the document ID



export const newDigest = v1.https.onCall(async (data, context) => {
    // Check if the request is authenticated
    if (!context.auth) {
        throw new v1.https.HttpsError("unauthenticated", "The request is not authenticated.");
    }
    // Create a new document in Firestore collection "digests"
    let document = {
        cAuthors: [],
        authors: [],
        creationTimestamp: admin.firestore.FieldValue.serverTimestamp(),
        editors: [context.auth.uid],
        cTitle: "",
        title: "",
        status: "Draft",
        cContent: "",
        content: "",
        cCategory: "",
        category: "",
        cCoverUrl: "",
        coverUrl: "",
        cMethodText: "",
        methodText: "",
        lastModified: admin.firestore.FieldValue.serverTimestamp(),
        cReference: "",
        reference: "",
        cSourceUrl: "",
        sourceUrl: "",
        imagesGenerated: 0,
        claps: 0,
        thumbnailOptions: [],
        publishedDigestRef: "", // Reference to the published digest
        // publishedDate: to be written by the function that publishes the digest
    };
    // Path users/drafts/{digestId}
    const docRef = await admin.firestore().collection("digests").add(document);

    // Create a subcollection "codes" in the document
    // create a 7 figure random code (letters and numbers)
    let code = Math.random().toString(36).substring(2, 8).toUpperCase();

    await docRef.collection("codes").doc(docRef.id).set({
        code: code
    });

    return { id: docRef.id };
});
