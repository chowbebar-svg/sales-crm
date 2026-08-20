import { initializeApp, getApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyC_JT72AhM9QX6-CZrGLwC8YzwC-L8S6v8",
    authDomain: "sales-crm-99fb3.firebaseapp.com",
    projectId: "sales-crm-99fb3",
    storageBucket: "sales-crm-99fb3.firebasestorage.app",
    messagingSenderId: "417089252750",
    appId: "1:417089252750:web:b0329aeb4dc12e65f808df",
    measurementId: "G-32LHKWDEBT"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);
export const auth = getAuth(app);
export { firebaseConfig, app };
