import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { IntegrationStoreService } from '../integrations/integration-store.service';
import { AiService } from '../ai/ai.service';

@Injectable()
export class MediaService {
  constructor(private readonly prisma:PrismaService,private readonly integrations:IntegrationStoreService,private readonly ai:AiService){}
  assets(workspaceId:string,siteId?:string){return this.prisma.mediaAsset.findMany({where:{workspaceId,...(siteId?{siteId}:{})},orderBy:{createdAt:'desc'},take:200})}
  connectPexels(workspaceId:string,apiKey:string){if(!apiKey?.trim())throw new BadRequestException('Pexels API key is required');return this.integrations.upsert({workspaceId,type:'PEXELS' as any,provider:'pexels',name:'Pexels',secrets:{apiKey},config:{attributionRequired:true}})}
  connectUnsplash(workspaceId:string,accessKey:string){if(!accessKey?.trim())throw new BadRequestException('Unsplash access key is required');return this.integrations.upsert({workspaceId,type:'UNSPLASH' as any,provider:'unsplash',name:'Unsplash',secrets:{accessKey},config:{hotlinkingRequired:true,attributionRequired:true}})}
  connectComfyUi(workspaceId:string,input:{baseUrl:string;workflow:Record<string,unknown>;clientId?:string}){
    let endpoint:URL;try{endpoint=new URL(input.baseUrl)}catch{throw new BadRequestException('A valid ComfyUI URL is required')}if(!['http:','https:'].includes(endpoint.protocol))throw new BadRequestException('ComfyUI must use HTTP or HTTPS');if(!input.workflow||typeof input.workflow!=='object')throw new BadRequestException('A ComfyUI API-format workflow is required');
    return this.integrations.upsert({workspaceId,type:'COMFYUI' as any,provider:'comfyui',name:'ComfyUI',config:{baseUrl:input.baseUrl.replace(/\/$/,''),workflow:input.workflow,clientId:input.clientId??randomUUID()}})
  }
  async search(workspaceId:string,input:{provider:'pexels'|'unsplash';query:string;orientation?:string;page?:number;perPage?:number}){
    this.assertSafe(input.query);if(!input.query?.trim())throw new BadRequestException('Query is required');
    if(input.provider==='pexels')return this.searchPexels(workspaceId,input);
    if(input.provider==='unsplash')return this.searchUnsplash(workspaceId,input);
    throw new BadRequestException('Unsupported image provider');
  }
  async adopt(workspaceId:string,input:{siteId:string;contentItemId?:string;provider:string;externalId?:string;name:string;url:string;width?:number;height?:number;mimeType?:string;alternativeText?:string;caption?:string;license?:Record<string,unknown>;attribution?:Record<string,unknown>;provenance?:Record<string,unknown>}){
    const site=await this.prisma.site.findFirst({where:{id:input.siteId,workspaceId}});if(!site)throw new NotFoundException('Site not found');
    if(input.contentItemId&&!await this.prisma.contentItem.findFirst({where:{id:input.contentItemId,siteId:input.siteId}}))throw new NotFoundException('Content item not found for this site');
    let sourceUrl:URL;try{sourceUrl=new URL(input.url)}catch{throw new BadRequestException('A valid media URL is required')}if(!['http:','https:'].includes(sourceUrl.protocol))throw new BadRequestException('Media URL must use HTTP or HTTPS');
    return this.prisma.mediaAsset.create({data:{workspaceId,siteId:input.siteId,contentItemId:input.contentItemId,provider:input.provider,sourceType:'LICENSED_EXTERNAL',externalId:input.externalId,name:input.name,url:input.url,mimeType:input.mimeType,width:input.width,height:input.height,alternativeText:input.alternativeText,caption:input.caption,license:(input.license??{}) as any,attribution:(input.attribution??{}) as any,provenance:(input.provenance??{}) as any,checksum:this.hash(input.url)}})
  }
  async generate(workspaceId:string,input:{siteId?:string;contentItemId?:string;prompt:string;negativePrompt?:string;width?:number;height?:number;purpose?:string}){
    this.assertSafe(input.prompt);const width=this.dimension(input.width??1200),height=this.dimension(input.height??630);
    if(input.siteId&&!await this.prisma.site.findFirst({where:{id:input.siteId,workspaceId}}))throw new NotFoundException('Site not found');
    const integration=await this.integrations.get(workspaceId,'COMFYUI' as any);
    const config=integration.config as any;const baseUrl=String(config.baseUrl??'').replace(/\/$/,'');const workflow=this.replace(JSON.parse(JSON.stringify(config.workflow??{})),{prompt:input.prompt,negative_prompt:input.negativePrompt??'',width,height});
    const request=await this.prisma.imageRequest.create({data:{workspaceId,siteId:input.siteId,contentItemId:input.contentItemId,provider:'comfyui',prompt:input.prompt,negativePrompt:input.negativePrompt,width,height,status:'RUNNING',provenance:{purpose:input.purpose??'content'}}});
    try{
      const queued=await this.json(`${baseUrl}/prompt`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:workflow,client_id:config.clientId??randomUUID()})});
      const promptId=String(queued.prompt_id??'');if(!promptId)throw new BadGatewayException('ComfyUI returned no prompt_id');
      const output=await this.pollComfy(baseUrl,promptId);
      const image=this.firstImage(output);if(!image)throw new BadGatewayException('ComfyUI completed without an image output');
      const url=`${baseUrl}/view?${new URLSearchParams({filename:String(image.filename),subfolder:String(image.subfolder??''),type:String(image.type??'output')})}`;
      const asset=await this.prisma.mediaAsset.create({data:{workspaceId,siteId:input.siteId??(await this.primarySite(workspaceId)),contentItemId:input.contentItemId,provider:'comfyui',sourceType:'GENERATED',externalId:promptId,name:String(image.filename??`generated-${request.id}.png`),url,mimeType:'image/png',width,height,alternativeText:input.purpose??input.prompt.slice(0,180),provenance:{promptId,prompt:input.prompt,negativePrompt:input.negativePrompt,workflowProvider:'comfyui'},license:{type:'generated',modelResponsibility:'installer'},checksum:this.hash(url)}});
      await this.prisma.imageRequest.update({where:{id:request.id},data:{status:'READY',resultAssetId:asset.id,provenance:{promptId,url}}});
      return {requestId:request.id,asset};
    }catch(error){await this.prisma.imageRequest.update({where:{id:request.id},data:{status:'FAILED',error:error instanceof Error?error.message:String(error)}});throw error}
  }
  async evaluate(workspaceId:string,assetId:string,input:{purpose:string;expectedAltText?:string}){
    const asset=await this.prisma.mediaAsset.findFirst({where:{id:assetId,workspaceId}});if(!asset)throw new NotFoundException('Media asset not found');
    const deterministic={dimensions:Boolean(asset.width&&asset.height),minimumWidth:(asset.width??0)>=800,hasAltText:Boolean(asset.alternativeText?.trim()),hasAttribution:asset.sourceType!=='LICENSED_EXTERNAL'||Object.keys((asset.attribution as any)??{}).length>0};
    let vision:any={};try{vision=await this.ai.evaluateImage(workspaceId,{imageUrl:asset.url,purpose:input.purpose,expectedAltText:input.expectedAltText??asset.alternativeText??undefined})}catch(error){vision={issues:[`Vision evaluation unavailable: ${error instanceof Error?error.message:String(error)}`]}}
    const base=[deterministic.dimensions,deterministic.minimumWidth,deterministic.hasAltText,deterministic.hasAttribution].filter(Boolean).length*15;
    const visionAverage=['relevance','clarity','brandSafety','accessibility'].reduce((sum,key)=>sum+(Number(vision[key])||0),0)/4;
    const qualityScore=Math.max(0,Math.min(100,Math.round(base+visionAverage*0.4)));
    const evaluation={deterministic,vision,qualityScore,purpose:input.purpose};
    await this.prisma.mediaAsset.update({where:{id:asset.id},data:{qualityScore,provenance:{...((asset.provenance as any)??{}),evaluation}}});
    return evaluation;
  }
  private async searchPexels(workspaceId:string,input:any){const integration=await this.integrations.get(workspaceId,'PEXELS' as any);const secret=this.integrations.readSecrets(integration.secretsEncrypted) as any;const params=new URLSearchParams({query:input.query,page:String(input.page??1),per_page:String(Math.min(input.perPage??20,80)),...(input.orientation?{orientation:input.orientation}:{})});const body:any=await this.json(`https://api.pexels.com/v1/search?${params}`,{headers:{Authorization:String(secret.apiKey)}});return{provider:'pexels',page:body.page,totalResults:body.total_results,results:(body.photos??[]).map((p:any)=>({externalId:String(p.id),name:p.alt||input.query,url:p.src?.large2x||p.src?.large||p.src?.original,previewUrl:p.src?.medium,width:p.width,height:p.height,alternativeText:p.alt,license:{provider:'Pexels',sourceUrl:p.url},attribution:{photographer:p.photographer,photographerUrl:p.photographer_url,sourceUrl:p.url},provenance:{rawId:p.id}}))}}
  private async searchUnsplash(workspaceId:string,input:any){const integration=await this.integrations.get(workspaceId,'UNSPLASH' as any);const secret=this.integrations.readSecrets(integration.secretsEncrypted) as any;const params=new URLSearchParams({query:input.query,page:String(input.page??1),per_page:String(Math.min(input.perPage??20,30)),content_filter:'high',...(input.orientation?{orientation:input.orientation}:{})});const body:any=await this.json(`https://api.unsplash.com/search/photos?${params}`,{headers:{Authorization:`Client-ID ${secret.accessKey}`}});return{provider:'unsplash',page:input.page??1,totalResults:body.total,results:(body.results??[]).map((p:any)=>({externalId:String(p.id),name:p.alt_description||p.description||input.query,url:p.urls?.regular,previewUrl:p.urls?.small,width:p.width,height:p.height,alternativeText:p.alt_description||p.description,license:{provider:'Unsplash',hotlinkingRequired:true,sourceUrl:p.links?.html},attribution:{photographer:p.user?.name,photographerUrl:p.user?.links?.html,sourceUrl:p.links?.html,downloadLocation:p.links?.download_location},provenance:{rawId:p.id,color:p.color}}))}}
  private async pollComfy(baseUrl:string,promptId:string){for(let attempt=0;attempt<120;attempt++){const history:any=await this.json(`${baseUrl}/history/${encodeURIComponent(promptId)}`);if(history?.[promptId])return history[promptId];await new Promise(r=>setTimeout(r,1000))}throw new BadGatewayException('ComfyUI generation timed out')}
  private firstImage(output:any){for(const node of Object.values(output?.outputs??{}) as any[]){const image=node?.images?.[0];if(image)return image}return null}
  private replace(value:any,replacements:Record<string,unknown>):any{if(typeof value==='string'){let result=value;for(const [key,replacement] of Object.entries(replacements))result=result.replaceAll(`{{${key}}}`,String(replacement));return result}if(Array.isArray(value))return value.map(v=>this.replace(v,replacements));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,this.replace(v,replacements)]));return value}
  private async primarySite(workspaceId:string){const site=await this.prisma.site.findFirst({where:{workspaceId},orderBy:{isPrimary:'desc'}});if(!site)throw new BadRequestException('Create a site before storing generated media');return site.id}
  private async json(url:string,init:RequestInit={}){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);try{const response=await fetch(url,{...init,signal:controller.signal});const text=await response.text();let body:any=text;try{body=text?JSON.parse(text):{}}catch{}if(!response.ok)throw new BadGatewayException(`${new URL(url).hostname} request failed (${response.status}): ${typeof body==='string'?body.slice(0,2000):JSON.stringify(body).slice(0,2000)}`);return body}finally{clearTimeout(timeout)}}
  private dimension(value:number){const n=Math.round(Number(value));if(!Number.isFinite(n)||n<256||n>4096)throw new BadRequestException('Image dimensions must be between 256 and 4096');return n}
  private hash(value:string){return createHash('sha256').update(value).digest('hex')}
  private assertSafe(text:string){const blocked=/\b(casino|sports betting|betting|gambling|porn|explicit sex|suicide method|self[- ]harm method|buy drugs|weapon instructions)\b/i;if(blocked.test(text))throw new BadRequestException('This installation does not generate or source age-restricted or dangerous promotional media')}
}
