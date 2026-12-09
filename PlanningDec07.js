/** Public repository: owner-specific planning data is not distributed. */
function hmDec07PlanningRows_(){return [];}
function hmDec07PlanningMerge_(state){return {state:JSON.parse(JSON.stringify(state)),added:[],skipped:[]};}
function hmDec07PlanningImportLocked_(sheet,old){return old;}
