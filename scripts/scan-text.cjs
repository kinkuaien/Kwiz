// Only exact publisher boilerplate at the END of a scan. Keep the files on disk
// and the raw "before" text in the review screen unchanged.
function scanText(value){
  const raw=String(value||'')
  const clean=raw
    .replace(/(?:^|\n)答案与解析以电子版形式呈现给大家[^\n]*售后群[^\n]*\n告,即可看到在线的答案与解析电子版[^\n]*\n刷题视频课,课程试听见如下,[^\n]*(?:\n第\s*\d+\s*页[^\n]*)?\s*$/u,'')
    .replace(/(?:^|\n)答案与解析电子\n版请查看售后群\n公告\s*$/u,'')
  return clean!==raw&&clean.trim()?clean.trimEnd():raw
}
module.exports={scanText}
