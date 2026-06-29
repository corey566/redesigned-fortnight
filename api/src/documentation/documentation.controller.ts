import { Controller,Get,Param,Query } from '@nestjs/common';import { ApiTags } from '@nestjs/swagger';import { DocumentationService } from './documentation.service';
@ApiTags('Help & Documentation') @Controller('documentation')
export class DocumentationController{constructor(private readonly service:DocumentationService){} @Get()list(@Query('workspaceId')w?:string){return this.service.list(w)} @Get(':slug')get(@Param('slug')s:string,@Query('workspaceId')w?:string){return this.service.get(s,w)}}
