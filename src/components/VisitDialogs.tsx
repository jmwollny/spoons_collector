import { useState } from 'react';
import type { PubLocation, VisitEntry } from '../types';
import { formatDate } from '../utils';
import type { VisitEditor } from '../hooks/useVisitEditor';
import { ConfirmDialog } from './ConfirmDialog';
import { VisitFormModal } from './VisitFormModal';
import { VisitHistory } from './VisitHistory';

type VisitDialogsProps = {
  // The selected pub, and its visits (newest first)
  pub: PubLocation;
  visits: VisitEntry[];
  isHistoryOpen: boolean;
  onCloseHistory: () => void;
  editor: VisitEditor;
  locations: PubLocation[];
  // The Add visit form's pub picker can pick any pub
  onSelectPub: (pubId: number) => void;
  onDeleteVisit: (visitId: string) => void;
};

/**
 * The visit dialogs: the selected pub's visits, confirming a deletion, and
 * the Add visit / Edit visit form
 */
export const VisitDialogs = ({
  pub,
  visits,
  isHistoryOpen,
  onCloseHistory,
  editor,
  locations,
  onSelectPub,
  onDeleteVisit,
}: VisitDialogsProps): React.JSX.Element => {
  // The visit waiting for the user to confirm its deletion
  const [pendingDelete, setPendingDelete] = useState<VisitEntry | null>(null);

  const confirmDelete = (): void => {
    if (!pendingDelete) return;
    onDeleteVisit(pendingDelete.id);
    setPendingDelete(null);
    // With no visits left, the list would be empty
    if (visits.length <= 1) onCloseHistory();
  };

  return (
    <>
      {isHistoryOpen && visits.length > 0 && (
        <VisitHistory
          pubName={pub.name}
          visits={visits}
          onAdd={() => {
            onCloseHistory();
            editor.openAdd();
          }}
          onEdit={(visit) => {
            onCloseHistory();
            editor.openEdit(visit);
          }}
          onDelete={setPendingDelete}
          onClose={onCloseHistory}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete visit?"
          message={
            <>
              Your visit to <strong>{pub.name}</strong> on {formatDate(pendingDelete.date)} and its rating will
              be deleted. This can't be undone.
            </>
          }
          confirmLabel="Delete visit"
          variant="danger"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {editor.isOpen && (
        <VisitFormModal editor={editor} locations={locations} selectedId={pub.id} onSelectPub={onSelectPub} />
      )}
    </>
  );
};
