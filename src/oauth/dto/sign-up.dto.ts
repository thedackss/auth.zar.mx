import { IntersectionType } from "@nestjs/swagger";
import { SignUpDto } from "@/auth/dto/sign-up.dto";
import { AuthorizeCheckDto } from "./authorize.dto";

/**
 * Sign-up from the /authorize flow: the app is identified like any PKCE
 * request (client_id + a registered redirect_uri) instead of an app key.
 */
export class OauthSignUpDto extends IntersectionType(
    SignUpDto,
    AuthorizeCheckDto,
) {}
