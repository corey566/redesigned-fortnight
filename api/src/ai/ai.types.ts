export type AiMessage = { role:'system'|'user'|'assistant'|'tool'; content:string; tool_call_id?:string; tool_calls?: any[] };
export type AiTool = { type:'function'; function:{ name:string; description:string; parameters:Record<string,unknown> } };
export type AiReply = { content:string; toolCalls:any[]; provider:string; model:string; usage?:unknown };
