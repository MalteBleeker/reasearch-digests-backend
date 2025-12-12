import admin from "firebase-admin";
// For parsing Office documents
import os from "os";
import { clapForPost } from "./src/endpoints/clapForPost.js";
import { createUser } from "./src/endpoints/createUser.js";
import { deleteDigest } from "./src/endpoints/deleteDigest.js";
import { extractHeadline } from "./src/endpoints/extractHeadline.js";
import { generateImage } from "./src/endpoints/generateImage.js";
import { guestAccess } from "./src/endpoints/guestAccess.js";
import { newDigest } from "./src/endpoints/newDigest.js";
import { publishDigest } from "./src/endpoints/publishDigest.js";
import { summarizeDocument } from "./src/endpoints/summarizeDocument.js";
import { sitemap } from "./src/endpoints/generateSitemap.js";



// Initialize the Firebase Admin SDK
admin.initializeApp();

export {
    clapForPost,
    createUser,
    deleteDigest,
    extractHeadline,
    generateImage,
    guestAccess,
    newDigest,
    publishDigest,
    summarizeDocument,
    sitemap
};

