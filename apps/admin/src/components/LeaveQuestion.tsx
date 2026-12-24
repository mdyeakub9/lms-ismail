import { Button, Modal } from "@lms/ui";
import { leaveText as t } from "../lib/messages.js";

/** Asks before a modal with texts that are not saved closes. */
export function LeaveQuestion({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  return (
    <Modal title={t.title} closeLabel={t.stay} onClose={onStay}>
      <p>{t.text}</p>
      <div className="modal-actions">
        <Button className="danger" onClick={onLeave}>{t.leave}</Button>
        <Button onClick={onStay}>{t.stay}</Button>
      </div>
    </Modal>
  );
}
