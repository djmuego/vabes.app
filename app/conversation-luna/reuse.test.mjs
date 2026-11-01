import test from 'node:test';
import assert from 'node:assert/strict';
import {draftClearsAfter} from './send-draft.mjs';
import {isNearBottom} from './transcript-scroll.mjs';
import {conversationToText} from './conversationText.mjs';
test('rejected sends keep the draft; accepted sends permit clearing',async()=>{assert.equal(await draftClearsAfter(Promise.resolve(false)),false);assert.equal(await draftClearsAfter(Promise.resolve(true)),true);});
test('reading older messages does not force scroll to bottom',()=>{assert.equal(isNearBottom({scrollTop:0,clientHeight:300,scrollHeight:900}),false);assert.equal(isNearBottom({scrollTop:590,clientHeight:300,scrollHeight:900}),true);});
test('conversation export uses chosen mascot name and retains real text',()=>{const out=conversationToText([{role:'assistant',text:'Task recorded',final:true}], 'Sofa');assert.match(out,/^Sofa: Task recorded/);assert.doesNotMatch(out,/Luna/);});
