/**
 * Quick edits of one field are one undo step (use-draft.ts). Something put in with a menu is a step of its own: calling
 * this before and after keeps it apart from the typing around it.
 */
let step = 0;
export const startNewStep = () => { step += 1; };
export const currentStep = () => step;
