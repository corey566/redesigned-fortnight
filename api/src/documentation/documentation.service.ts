import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class DocumentationService{
 constructor(private readonly prisma:PrismaService){}
 list(workspaceId?:string){return this.prisma.documentationPage.findMany({where:{published:true,OR:[{workspaceId:null},...(workspaceId?[{workspaceId}]:[])]},orderBy:[{category:'asc'},{sortOrder:'asc'}]})}
 get(slug:string,workspaceId?:string){return this.prisma.documentationPage.findFirst({where:{slug,published:true,OR:[{workspaceId:null},...(workspaceId?[{workspaceId}]:[])]}})}
}
