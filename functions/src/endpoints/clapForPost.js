import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";


export const clapForPost = v1.https.onCall(async (data, context) => {

    // check if authenticated
    if (!data.id) {
        throw new v1.https.HttpsError("noDigestId", "No digest ID provided.");
    }

    // Get the digest document
    const digestRef = admin.firestore().collection("digests").doc(data.id);

    // Increment claps
    await digestRef.update({
        claps: admin.firestore.FieldValue.increment(1),
    });

    return true;
}
);
