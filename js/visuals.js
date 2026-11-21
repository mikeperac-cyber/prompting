(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PromptForgeVisuals = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function build(raw, options) {
    var text = String(raw || ''), opts = options || {}, mode = opts.visualMode || 'auto';
    // Fenced and quoted material is source, not a request to enable visuals.
    var instructions = text.replace(/```[\s\S]*?```/g, ' ').replace(/"[^"\n]*"|'[^'\n]*'/g, ' ');
    var excluded = instructions + ' ' + (opts.avoid ? 'avoid ' + opts.avoid : '');
    var diagram = /\b(?:diagram|flowchart|flow chart|mermaid)s?\b/i.test(instructions);
    var schema = /\b(?:schema|json schema|data model)s?\b/i.test(instructions);
    var noDiagram = /\b(?:no|without|avoid|do not (?:use|include))\s+(?:any\s+)?(?:diagrams?|flowcharts?|visuals?)\b/i.test(excluded);
    var noSchema = /\b(?:no|without|avoid|do not (?:use|include))\s+(?:any\s+)?(?:schemas?|json)\b/i.test(excluded);
    var positiveDiagram = /\b(?:include|add|create|make|provide|generate|with)\s+(?:an?\s+)?(?:diagram|flowchart|flow chart|mermaid)\b/i.test(instructions);
    var positiveSchema = /\b(?:include|add|create|make|provide|generate|with)\s+(?:an?\s+)?(?:schema|json schema|data model)\b/i.test(instructions);
    var wantDiagram = mode === 'diagram' || mode === 'both' || (mode !== 'none' && (positiveDiagram || mode === 'auto' && diagram && !noDiagram));
    var wantSchema = mode === 'schema' || mode === 'both' || (mode !== 'none' && (positiveSchema || mode === 'auto' && schema && !noSchema));
    var conflict = '';
    if ((wantDiagram && noDiagram) || (wantSchema && noSchema)) conflict = 'Conflict: the requested visual is also prohibited. Choose which instruction to follow.';
    if (/\b(?:plain text only|no markdown|json only)\b/i.test(text + ' ' + (opts.outputFormat || '')) && (wantDiagram || wantSchema)) conflict = 'Conflict: the requested visual may not fit the specified output format. Choose which instruction to follow.';
    if (conflict) return {context:'', responseInstructions:'', conflict:conflict};
    if (mode === 'none') return {context:'', responseInstructions:'', conflict: (diagram && !noDiagram || schema && !noSchema) ? 'Conflict: the request asks for a visual, but visuals are disabled. Choose which instruction to follow.' : ''};
    var blocks = [], resultInstructions = [];
    if (wantDiagram) {
      blocks.push('Diagram template (placeholders only; replace with supplied facts). Description: two unspecified items; no relationship is asserted.\n\n```mermaid\nflowchart TD\n  A["{{item 1}}"]\n  B["{{item 2}}"]\n```');
      resultInstructions.push('Provide an appropriate Mermaid diagram in the answer, plus a plain-language description. Mark unknown relationships as placeholders.');
    }
    if (wantSchema) {
      blocks.push('Schema template (placeholders only; replace with supplied facts). Description: an unspecified field and value.\n\n```json\n{\n  "{{field}}": "{{value}}"\n}\n```');
      resultInstructions.push('Provide an appropriate JSON schema or example in the answer and explain its fields. Mark unknown details as placeholders.');
    }
    return {context: blocks.join('\n\n'), responseInstructions: resultInstructions.join('\n'), conflict:''};
  }
  return {build:build};
});
