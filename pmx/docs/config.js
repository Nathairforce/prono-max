// Configuration publique de Firebase (ce n'est pas un secret : elle est visible par tous les navigateurs).
// Remplace les "A_REMPLIR" par les valeurs de ton projet (Console Firebase → Paramètres du projet → Tes applications).
self.PM_CONFIG = {
  firebase: {
    apiKey: "A_REMPLIR",
    authDomain: "A_REMPLIR.firebaseapp.com",
    projectId: "A_REMPLIR",
    storageBucket: "A_REMPLIR.appspot.com",
    messagingSenderId: "A_REMPLIR",
    appId: "A_REMPLIR"
  },
  // Clé « Web Push » (Console Firebase → Paramètres du projet → Cloud Messaging → Certificats Web Push).
  vapidKey: ""
};
if (self.PM_CONFIG.firebase.apiKey === "A_REMPLIR") self.PM_CONFIG.firebase.apiKey = "";
