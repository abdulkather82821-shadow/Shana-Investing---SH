import { aiUsable, authRequired, json } from '../server/http.js';

export async function GET() {
  return json({ aiEnabled: aiUsable(), aiRequiresSignIn: authRequired() });
}
