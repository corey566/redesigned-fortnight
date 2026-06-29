import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { AppModule } from './app.module';

async function bootstrap(){
 const app=await NestFactory.create(AppModule,{bufferLogs:true});
 const config=app.get(ConfigService);
 app.use(helmet({contentSecurityPolicy:false}));app.use(compression());
 const configuredOrigins=(config.get<string>('CORS_ORIGINS')||config.get<string>('APP_UI_URL','http://localhost:3000')).split(',').map((value)=>value.trim()).filter(Boolean);
 app.enableCors({origin:(origin:string|undefined,callback:(error:Error|null,allow?:boolean)=>void)=>{if(!origin||configuredOrigins.includes(origin)) return callback(null,true);return callback(new Error('Origin not allowed by CORS policy'),false)},credentials:true});
 app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
 const prefix=config.get<string>('API_PREFIX','api/v1');app.setGlobalPrefix(prefix);
 const swagger=new DocumentBuilder().setTitle('SearchWeave OS API').setDescription('Competitor-centered SEO automation, Strapi publishing, local AI and remote infrastructure control.').setVersion('0.5.0').addBearerAuth().build();
 SwaggerModule.setup(`${prefix}/docs`,app,SwaggerModule.createDocument(app,swagger));
 await app.listen(config.get<number>('PORT',8080),'0.0.0.0');
}
bootstrap();
