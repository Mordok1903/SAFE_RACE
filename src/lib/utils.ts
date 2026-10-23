import {clsx,type ClassValue} from 'clsx'
import {twMerge} from 'tailwind-merge'
import {dateTime} from '@/lib/display'
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs))}
export function formatDate(value:string|Date){return dateTime(typeof value==='string'?value:value.toISOString())}
export function generateRandomCode(length=6){const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';let result='';for(let i=0;i<length;i++)result+=chars.charAt(Math.floor(Math.random()*chars.length));return result}
export function generateSlug(name:string){const clean=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)+/g,'');return (clean||'item')+'-'+Math.floor(Math.random()*9000+1000)}

