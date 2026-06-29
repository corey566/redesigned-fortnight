"use client";
import { useEffect,useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminIdentity } from "@/components/AdminGate";
import { PortalLoading } from "@/components/PortalGate";
import { apiRequest } from "@/lib/api";
interface Lead{id:string;name:string;email:string;company?:string;message?:string;source?:string;createdAt:string;}
export default function LeadsAdminPage(){const{identity,loading}=useAdminIdentity();const[rows,setRows]=useState<Lead[]>([]);const[error,setError]=useState("");useEffect(()=>{if(identity?.user.isPlatformAdmin)apiRequest<Lead[]>("/leads").then(setRows).catch((e)=>setError(e.message));},[identity]);if(loading||!identity?.user.isPlatformAdmin)return <AdminShell><PortalLoading/></AdminShell>;return <AdminShell><div className="portal-top"><div><span className="eyebrow">Sales</span><h1 style={{fontSize:"2.8rem",marginTop:8}}>Leads</h1></div></div>{error&&<div className="notice">{error}</div>}<div className="table-wrap"><table><thead><tr><th>Contact</th><th>Company</th><th>Message</th><th>Source</th><th>Received</th></tr></thead><tbody>{rows.map((row)=><tr key={row.id}><td><strong>{row.name}</strong><br/><a href={`mailto:${row.email}`}>{row.email}</a></td><td>{row.company??"—"}</td><td style={{whiteSpace:"normal",minWidth:300}}>{row.message??"—"}</td><td>{row.source??"—"}</td><td>{new Date(row.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div></AdminShell>}
