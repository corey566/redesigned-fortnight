import { IsIn, IsString } from "class-validator";
export class CheckoutDto {
  @IsString()
  @IsIn(["professional", "agency", "enterprise"])
  plan!: "professional" | "agency" | "enterprise";
}
