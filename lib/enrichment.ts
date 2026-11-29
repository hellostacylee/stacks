/** Preserve coverage from the beginning, middle and end of long pages. */
export function limitSource(text:string,maxChars=24000):{text:string;truncated:boolean}{
 const clean=text.trim();if(clean.length<=maxChars)return {text:clean,truncated:false};
 const separator='\n\n[Source excerpt omitted for length]\n\n';const budget=maxChars-separator.length*2;const first=Math.floor(budget*.5), middle=Math.floor(budget*.25), last=budget-first-middle;const midStart=Math.max(first,Math.floor((clean.length-middle)/2));
 return {text:clean.slice(0,first)+separator+clean.slice(midStart,midStart+middle)+separator+clean.slice(-last),truncated:true};
}
export function estimateCost(model:string,inputTokens:number|undefined,outputTokens:number|undefined):number|null{
 if(inputTokens===undefined||outputTokens===undefined)return null;
 const defaultRates=model==='openai/gpt-5-mini'?[.25,2]:null;
 const configuredInput=process.env.AI_INPUT_USD_PER_MILLION,configuredOutput=process.env.AI_OUTPUT_USD_PER_MILLION;
 const input=configuredInput===undefined?defaultRates?.[0]:Number(configuredInput);const output=configuredOutput===undefined?defaultRates?.[1]:Number(configuredOutput);
 if(input===undefined||output===undefined||!Number.isFinite(input)||!Number.isFinite(output))return null;
 return (inputTokens*input+outputTokens*output)/1000000;
}
