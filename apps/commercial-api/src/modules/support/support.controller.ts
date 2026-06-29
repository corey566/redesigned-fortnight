import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import type { AuthContext } from "../../common/auth.types.js";
import { CurrentAuth } from "../../common/decorators/current-auth.decorator.js";
import {
  AddTicketMessageDto,
  CreateTicketDto,
  UpdateTicketDto,
} from "./support.dto.js";
import { SupportService } from "./support.service.js";

@Controller("support/tickets")
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return this.support.list(auth);
  }

  @Post()
  create(@Body() dto: CreateTicketDto, @CurrentAuth() auth: AuthContext) {
    return this.support.create(dto, auth);
  }

  @Post(":ticketId/messages")
  addMessage(
    @Param("ticketId") ticketId: string,
    @Body() dto: AddTicketMessageDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.support.addMessage(ticketId, dto, auth);
  }

  @Patch(":ticketId")
  update(
    @Param("ticketId") ticketId: string,
    @Body() dto: UpdateTicketDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.support.update(ticketId, dto, auth);
  }
}
