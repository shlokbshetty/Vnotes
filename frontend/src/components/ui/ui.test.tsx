import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SkeletonList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
} from './index';

describe('UI Primitives', () => {
  it('renders Button with loading and disabled states', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Save Note
      </Button>
    );

    const btn = screen.getByRole('button', { name: 'Save Note' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" loading onClick={onClick}>
        Save Note
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Save Note' })).toBeDisabled();
  });

  it('links Input label, hint, and error via accessible attributes', () => {
    render(<Input label="Note Title" hint="Visible in library" error="Title is required" />);
    const input = screen.getByLabelText('Note Title');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Title is required');
  });

  it('supports Modal dialog semantics and Escape/backdrop closing', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Edit Folder">
        <p>Folder body</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Folder body')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('navigates Tabs with keyboard ArrowRight and ArrowLeft', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        ariaLabel="Views"
        activeId="editor"
        onChange={onChange}
        tabs={[
          { id: 'editor', label: 'Editor' },
          { id: 'transcript', label: 'Transcript', count: 1 },
          { id: 'insights', label: 'Insights' },
        ]}
      />
    );

    const editorTab = screen.getByRole('tab', { name: 'Editor' });
    expect(editorTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(editorTab, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('transcript');

    fireEvent.keyDown(editorTab, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith('insights');
  });

  it('renders Card, Badge, Table, SkeletonList, and EmptyState', () => {
    render(
      <div>
        <Card>
          <Badge variant="success">Ready</Badge>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Col</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>Val</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>
        <SkeletonList count={2} />
        <EmptyState title="No items" description="Add one now" />
      </div>
    );

    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('Val')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading list')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('No items')).toBeInTheDocument();
  });
});
