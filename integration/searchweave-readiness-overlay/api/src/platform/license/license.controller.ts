import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
} from "@nestjs/common";
import { LicenseService } from "./license.service";

@Controller("system/license")
export class LicenseController {
  constructor(private readonly licenses: LicenseService) {}

  @Get()
  getStatus() {
    return this.licenses.getStatus(true);
  }

  @Post("activate")
  activate(@Body() body: { activationKey?: string }) {
    const activationKey = body.activationKey?.trim();
    if (!activationKey || activationKey.length < 20) {
      throw new BadRequestException("A valid activation key is required.");
    }
    return this.licenses.activateCommercialLicense({ activationKey });
  }

  @Post("refresh")
  refresh() {
    return this.licenses.refreshCommercialLicense();
  }
}
