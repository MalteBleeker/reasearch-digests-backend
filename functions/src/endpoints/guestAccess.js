import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";




export const guestAccess = v1.https.onCall(async (data, context) => {

    // check if authenticated
    if (!context.auth || !data.id) {
        throw new v1.https.HttpsError("unauthenticated", "The request is not authenticated.");
    }

    // Check if code is correct
    const codeRef = admin.firestore().collection("digests").doc(data.id).collection("codes").doc(data.id);
    const code = await codeRef.get();
    
    // Compare with data.code
    if (!code.exists || code.data().code != data.code) {
        throw new v1.https.HttpsError("permission-denied", "Code is incorrect.");

    }

    // Arrayunion of the user id to the editors array
    const digestRef = admin.firestore().collection("digests").doc(data.id);
    await digestRef.update({
        editors: admin.firestore.FieldValue.arrayUnion(context.auth.uid),
    });

    return true;
}
);
