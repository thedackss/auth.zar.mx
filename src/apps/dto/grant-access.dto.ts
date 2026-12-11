import { IsEmail, IsIn, IsOptional, MaxLength } from "class-validator";
import { LOCALES, type Locale } from "@/common/locale";

export class GrantAccessDto {
    /**
     * Email to grant. Binds to the existing user with that email; otherwise a
     * passwordless user is created and emailed an invite to set a password.
     * @example "user@example.com"
     */
    @IsEmail()
    @MaxLength(254)
    email: string;

    /**
     * Language of the invite email and of the new account's future emails.
     * Defaults to the admin's own locale.
     * @example "es"
     */
    @IsOptional()
    @IsIn(LOCALES)
    lang?: Locale;
}

export class InviteDto {
    /** Language for the account when the grant has no user yet (legacy email grants). */
    @IsOptional()
    @IsIn(LOCALES)
    lang?: Locale;
}
