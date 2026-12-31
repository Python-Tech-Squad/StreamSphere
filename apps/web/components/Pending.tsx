'use client';
import { useLinkStatus } from 'next/link';
import { useFormStatus } from 'react-dom';

/** Put inside a link or form: while it loads, the results on the page fade back (see `.pending-mark` in globals.css). */
export function LinkPending() {
  return useLinkStatus().pending ? <span className="pending-mark" hidden /> : null;
}
export function FormPending() {
  return useFormStatus().pending ? <span className="pending-mark" hidden /> : null;
}
