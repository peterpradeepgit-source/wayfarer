import { useState } from 'react';
import { ArrowLeft, Settings2, Shield } from 'lucide-react';
import { PROVIDER_PRESETS, saveProviderConfig, testProviderConnection, type ProviderConfig } from '../ai/provider';

type ProviderSettingsPageProps={
 initialConfig:ProviderConfig;
 onSave:(config:ProviderConfig)=>void;
 onBack:()=>void;
};

/** Settings screen for configuring OpenAI-compatible AI endpoints, presets, and connection tests. */
export function ProviderSettingsPage({initialConfig,onSave,onBack}:ProviderSettingsPageProps){
 const [config,setConfig]=useState<ProviderConfig>(initialConfig);
 const [saved,setSaved]=useState(false);
 const [testing,setTesting]=useState(false);
 const [testStatus,setTestStatus]=useState<{ok:boolean;message:string}|null>(null);
 const [presetNote,setPresetNote]=useState('');

 const applyPreset=(presetId:string)=>{
  const preset=PROVIDER_PRESETS.find(item=>item.id===presetId);
  if(!preset)return;
  setConfig(current=>({...current,endpoint:preset.endpoint,model:preset.model,...(preset.requiresKey?{}:{apiKey:''})}));
  setPresetNote(preset.note);
  setTestStatus(null);
 };

 return (
  <div className="creator-wrap">
   <button className="back-link" onClick={onBack}><ArrowLeft size={15}/> Back</button>
   <div className="settings-page">
    <div className="eyebrow"><Settings2 size={14}/> CONFIGURATION</div>
    <h1>Dungeon Master<br/><em>provider</em></h1>
    <p>Connect an OpenAI-compatible chat-completions model, or leave empty to stay in local story mode. Turn history and context are compressed and output tokens capped automatically to keep API usage lean.</p>
    <div className="preset-group">
     <div className="stats-label">QUICK PRESETS <span>RECOMMENDED LOW-COST MODELS</span></div>
     <div className="preset-row">
      {PROVIDER_PRESETS.map(preset=>(
       <button type="button" key={preset.id} className={`preset-btn ${config.endpoint.trim()===preset.endpoint?'active':''}`} onClick={()=>applyPreset(preset.id)}>
        {preset.label}
       </button>
      ))}
     </div>
     {presetNote&&<p className="preset-note">{presetNote}</p>}
    </div>
    <label>Endpoint URL<input placeholder="https://your-provider.example/v1" value={config.endpoint} onChange={e=>{setConfig({...config,endpoint:e.target.value});setTestStatus(null);}}/></label>
    <label>Model<input placeholder="model-name" value={config.model} onChange={e=>{setConfig({...config,model:e.target.value});setTestStatus(null);}}/></label>
    {/^gemini-(?:3|4)/i.test(config.model.trim())&&(
     <p className="preset-note">
      Gemini 3/4 models always run internal thinking and can take 20–40s.{' '}
      <button type="button" className="text-link" onClick={()=>{setConfig(c=>({...c,model:'gemini-2.5-flash'}));setTestStatus(null);}}>Switch to gemini-2.5-flash (fastest)</button>
     </p>
    )}
    <label>API key <span className="optional">OPTIONAL FOR LOCAL PROVIDERS</span><input type="password" autoComplete="off" placeholder="Stored for this browser session only" value={config.apiKey??''} onChange={e=>{setConfig({...config,apiKey:e.target.value});setTestStatus(null);}}/></label>
    <div className="provider-warning">
     <Shield size={15}/>
     <span>Browser-held API keys are exposed to this browser environment and sent directly to your configured endpoint. The key is kept in session storage and cleared when the browser session ends. Only connect to a provider you trust.</span>
    </div>
    <div className="import-actions">
     <button className="primary-btn" onClick={()=>{const normalized=saveProviderConfig(config);setConfig(normalized);onSave(normalized);setSaved(true);setTimeout(()=>setSaved(false),2200);}}>
      {saved?'Saved':'Save provider settings'} <span>→</span>
     </button>
     <button
      type="button"
      className="secondary-btn"
      disabled={testing||!config.endpoint.trim()||!config.model.trim()}
      onClick={async()=>{setTesting(true);setTestStatus(null);setTestStatus(await testProviderConnection(config));setTesting(false);}}
     >
      {testing?'Testing…':'Test connection'}
     </button>
     <button
      type="button"
      className="secondary-btn"
      onClick={()=>{const cleared=saveProviderConfig({endpoint:'',model:'',apiKey:''});setConfig(cleared);onSave(cleared);setPresetNote('');setTestStatus(null);}}
     >
      Clear
     </button>
    </div>
    {testStatus&&<div className={testStatus.ok?'test-ok':'form-error'} role="status">{testStatus.message}</div>}
    <div className="form-foot">
     <span className="status-dot"/>{' '}
     {Boolean(config.endpoint.trim())!==Boolean(config.model.trim())?'Provider setup incomplete':config.endpoint.trim()&&config.model.trim()?'Custom provider configured':'Local story mode active'}
    </div>
   </div>
  </div>
 );
}
