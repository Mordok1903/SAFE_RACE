"use client"
import {useState} from 'react'
import DeviceProvision from '@/components/DeviceProvision'
import DeviceNetworkSetup from '@/components/DeviceNetworkSetup'
export default function DeviceManager({event,options,endpoint}:{event:string;options:{id:string;name:string}[];endpoint:string}){const [credential,setCredential]=useState<{token:string;endpoint:string}|null>(null);return <div className="space-y-6"><DeviceNetworkSetup token={credential?.token} endpoint={credential?.endpoint||endpoint}/><DeviceProvision event={event} options={options} onCredential={setCredential}/></div>}
