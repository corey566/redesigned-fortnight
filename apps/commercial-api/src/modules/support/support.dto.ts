import { IsIn, IsOptional, IsString, Length } from "class-validator";

export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TicketStatus = "OPEN" | "PENDING" | "RESOLVED" | "CLOSED";

export class CreateTicketDto {
  @IsString()
  @Length(3, 200)
  subject!: string;

  @IsString()
  @Length(3, 10000)
  message!: string;

  @IsOptional()
  @IsString()
  @IsIn(["LOW", "NORMAL", "HIGH", "URGENT"])
  priority?: TicketPriority;
}

export class AddTicketMessageDto {
  @IsString()
  @Length(1, 10000)
  body!: string;
}

export class UpdateTicketDto {
  @IsOptional()
  @IsString()
  @IsIn(["OPEN", "PENDING", "RESOLVED", "CLOSED"])
  status?: TicketStatus;

  @IsOptional()
  @IsString()
  @IsIn(["LOW", "NORMAL", "HIGH", "URGENT"])
  priority?: TicketPriority;

  @IsOptional()
  @IsString()
  @Length(0, 120)
  assignedTo?: string;
}
