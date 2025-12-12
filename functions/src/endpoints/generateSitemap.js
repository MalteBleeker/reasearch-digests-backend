
import admin from "firebase-admin";
import * as v1 from "firebase-functions/v1";

// Generate a dynamic sitemap

export const sitemap = v1.https.onRequest(async (req, res) => {

    const generateSitemap = async () => {
        const baseUrl = 'https://researchdigests.com';
        let urls = [];
      
        // Add static routes
        urls.push(`${baseUrl}/`);
        urls.push(`${baseUrl}/login`);
        urls.push(`${baseUrl}/signup`);
        urls.push(`${baseUrl}/imprint`);

        // Add dynamic routes (fetch all digests and for each digest, add a route)
        const digests = await admin.firestore().collection('digests').where('status', '==', 'Published').get();
        digests.forEach(doc => {
            urls.push(`${baseUrl}/digest/${doc.id}`);
        });

        return urls;

    }

    const urls = await generateSitemap();
    const xml = urls.map(url => `<url><loc>${url}</loc></url>`).join('');
    res.set('Content-Type', 'text/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`);
    console.log('Sitemap generated');
    return;
}
);

