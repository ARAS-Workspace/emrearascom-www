/**
 * The door of the signature under the introduction of the home page. Code
 * under src takes the component from here (the home page:
 * './components/SignatureComponent') and names no file of the folder by its
 * own path. One build script reads a file of this folder:
 * tools/scripts/generate-icons.js draws logo.png from signature.svg and holds
 * its path.
 */
export { default as SignatureComponent } from './SignatureComponent';
