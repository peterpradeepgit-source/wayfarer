import { create } from 'zustand';
import type { Campaign } from '../domain';
type Store={campaigns:Campaign[];setCampaigns:(c:Campaign[])=>void;upsert:(c:Campaign)=>void;remove:(id:string)=>void};
export const useCampaignStore=create<Store>(set=>({campaigns:[],setCampaigns:campaigns=>set({campaigns}),upsert:c=>set(s=>({campaigns:[c,...s.campaigns.filter(x=>x.id!==c.id)]})),remove:id=>set(s=>({campaigns:s.campaigns.filter(c=>c.id!==id)}))}));
