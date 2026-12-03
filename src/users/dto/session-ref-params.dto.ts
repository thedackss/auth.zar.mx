import { IsUUID, Matches } from "class-validator";

export class SessionRefParamsDto {
    @IsUUID()
    id: string;

    /** Session ref as listed by GET /users/:id/sessions. */
    @Matches(/^[A-Za-z0-9_-]{16}$/)
    ref: string;
}

export class UserFamilyParamsDto {
    @IsUUID()
    id: string;

    @IsUUID()
    familyId: string;
}
