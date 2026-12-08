// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAeandKdmYYk665MBfcEomNPeOot7-l_-s",
  authDomain: "intranet-8a917.firebaseapp.com",
  databaseURL: "https://intranet-8a917-default-rtdb.firebaseio.com",
  projectId: "intranet-8a917",
  storageBucket: "intranet-8a917.firebasestorage.app",
  messagingSenderId: "483863559932",
  appId: "1:483863559932:web:edc951965ff7574cf5a179",
  measurementId: "G-JHS0547MZC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
