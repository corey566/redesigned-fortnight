import { Injectable } from '@nestjs/common';
import { RiskLevel } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class PolicyService{
 constructor(private readonly prisma:PrismaService){}
 async decision(workspaceId:string,risk:RiskLevel,mutation:boolean){
  const w=await this.prisma.workspace.findUniqueOrThrow({where:{id:workspaceId}});
  if(mutation&&w.automationPaused)return{allowed:false,approval:false,reason:'Automation is paused'};
  if(!mutation||risk==='READ')return{allowed:true,approval:false};
  if(w.autonomyMode==='ADVISORY')return{allowed:false,approval:true,reason:'Advisory mode'};
  if(w.autonomyMode==='APPROVAL')return{allowed:false,approval:true,reason:'Approval mode'};
  if(w.autonomyMode==='CONTROLLED'&&['MEDIUM','HIGH','CRITICAL'].includes(risk))return{allowed:false,approval:true,reason:'Controlled mode requires approval'};
  if(w.autonomyMode==='AUTONOMOUS'&&['HIGH','CRITICAL'].includes(risk)&&!w.allowHighRiskAuto)return{allowed:false,approval:true,reason:'High-risk automation is disabled'};
  return{allowed:true,approval:false};
 }
}
