import { OAuth2Client } from "google-auth-library";
import { HttpError } from "./httpError.js";

const client = new OAuth2Client({
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  redirectUri: process.env.GOOGLE_REDIRECT_URI
});

export interface GooglePayload {
  googleId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  pictureUrl?: string;
}

const INVALID_SIGN_IN = new HttpError(401, "La connexion avec Google a échoué.");

export function getGoogleAuthUrl(state: string): string {
  return client.generateAuthUrl({
    scope: ["openid", "email", "profile"],
    // Otherwise Google signs in the last account again: nobody else could on a shared computer.
    prompt: "select_account",
    state
  });
}

/**
 * Exchanges an authorization code for tokens and verifies the ID token. Rejects an
 * unverified email here, at the one place every entry point (direct sign-in and invitation
 * acceptance) funnels through — never returns a payload Google hasn't confirmed ownership of.
 */
export async function exchangeGoogleCode(code: string): Promise<GooglePayload> {
  let idToken: string | null | undefined;
  try {
    ({ tokens: { id_token: idToken } } = await client.getToken(code));
  } catch {
    throw INVALID_SIGN_IN;
  }
  if (!idToken) throw INVALID_SIGN_IN;

  let payload;
  try {
    payload = (
      await client.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID })
    ).getPayload();
  } catch {
    throw INVALID_SIGN_IN;
  }
  if (!payload?.sub || !payload.email || !payload.email_verified) throw INVALID_SIGN_IN;

  return {
    googleId: payload.sub,
    email: payload.email,
    firstName: payload.given_name,
    lastName: payload.family_name,
    pictureUrl: payload.picture
  };
}
