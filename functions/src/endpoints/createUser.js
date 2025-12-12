import { FieldValue } from "@google-cloud/firestore";
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";




export const createUser = v1.https.onCall(async (data, context) => {
    if (!data.email) {
        throw new v1.https.HttpsError("no mail provided");
    }

    let document = {
        mail: data?.email,
        type: data?.researcher ? "academic" : "practitioner",
        userCreationTimestamp: admin.firestore.FieldValue.serverTimestamp()
    };

    const userRef = await admin.firestore().collection("users").add(document);

    return true;
});
