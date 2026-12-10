import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { computeRemainingTimerSeconds } from '@/lib/data/client';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { DEMO_ADMIN_ID } from '@/lib/data/seedData';
import type { DiscussionMessage, ReadingRoom, RoomPresencePeer } from '@/types/domain';

describe('Phase 3 Virtual Reading Rooms: Two-Session Presence, Shared Timer & Moderation', () => {
  it('syncs presence and a single shared timer between two simultaneous sessions', async () => {
    const clientA = new MockDataAdapter({ isolatedSession: true });
    const clientB = new MockDataAdapter({ isolatedSession: true });

    const alice = await clientA.signIn('alice@lamplit.edu', 'Password123!');
    const bob = await clientB.signIn('bob@lamplit.edu', 'Password123!');

    // Alice creates a private room with capacity 2
    const createdRoom = await clientA.createRoom(alice.profile.id, {
      name: 'Two-Session Sync Test',
      description: 'Testing live presence and shared timer',
      visibility: 'private',
      theme: 'midnight_library',
      mode: 'silent',
      maxCapacity: 2,
      bookId: null,
    });

    // Bob joins via room code as anonymous
    const bobJoin = await clientB.joinRoom(bob.profile.id, {
      roomCode: createdRoom.roomCode,
      privacyMode: 'anonymous',
    });
    expect(bobJoin.room.id).toBe(createdRoom.id);

    let peersSeenByA: RoomPresencePeer[] = [];
    let peersSeenByB: RoomPresencePeer[] = [];
    let roomSeenByB: ReadingRoom | null = null;
    const messagesSeenByB: DiscussionMessage[] = [];

    const unsubA = clientA.subscribeRoom(
      createdRoom.id,
      {
        userId: alice.profile.id,
        displayName: alice.profile.displayName,
        privacyMode: 'show_name',
        isHost: true,
      },
      {
        onRoomChange: () => undefined,
        onPresenceChange: (peers) => {
          peersSeenByA = peers;
        },
        onMembersChange: () => undefined,
        onMessageReceived: () => undefined,
      }
    );

    const unsubB = clientB.subscribeRoom(
      createdRoom.id,
      {
        userId: bob.profile.id,
        displayName: bob.profile.displayName,
        privacyMode: 'anonymous',
        isHost: false,
      },
      {
        onRoomChange: (room) => {
          roomSeenByB = room;
        },
        onPresenceChange: (peers) => {
          peersSeenByB = peers;
        },
        onMembersChange: () => undefined,
        onMessageReceived: (msg) => {
          messagesSeenByB.push(msg);
        },
      }
    );

    // Both sessions see 2 active readers, and Bob's identity is masked as Anonymous Reader
    expect(peersSeenByA.length).toBe(2);
    expect(peersSeenByB.length).toBe(2);
    expect(peersSeenByA.some((p) => p.displayName === 'Alice Chen')).toBe(true);
    expect(peersSeenByA.some((p) => p.displayName === 'Anonymous Reader')).toBe(true);

    // Alice starts the shared timer -> Bob immediately receives the running timer state
    const started = await clientA.controlTimer(alice.profile.id, createdRoom.id, 'start');
    expect(started.timerStatus).toBe('running');
    expect(roomSeenByB).not.toBeNull();
    expect(roomSeenByB!.timerStatus).toBe('running');
    expect(roomSeenByB!.timerStartedAt).toBe(started.timerStartedAt);
    expect(computeRemainingTimerSeconds(roomSeenByB!)).toBeLessThanOrEqual(1500);

    // Silent Mode rejects chat messages
    await expect(
      clientB.sendRoomMessage(bob.profile.id, createdRoom.id, 'Hello!')
    ).rejects.toThrow(/Silent Mode/i);

    // Switching to Discussion Mode delivers messages to Bob
    await clientA.updateRoomSettings(alice.profile.id, createdRoom.id, { mode: 'discussion' });
    await clientA.sendRoomMessage(alice.profile.id, createdRoom.id, 'Break time!');
    expect(messagesSeenByB).toHaveLength(1);
    expect(messagesSeenByB[0].content).toBe('Break time!');

    // Capacity limit (maxCapacity = 2) rejects a 3rd student
    const clientC = new MockDataAdapter({ isolatedSession: true });
    const charlie = await clientC.signUp({
      email: 'charlie@lamplit.edu',
      password: 'Password123!',
      displayName: 'Charlie',
    });
    await expect(
      clientC.joinRoom(charlie.profile.id, {
        roomCode: createdRoom.roomCode,
        privacyMode: 'show_name',
      })
    ).rejects.toThrow(/maximum capacity/i);

    // Host kicks Bob -> Bob cannot rejoin
    await clientA.kickMember(alice.profile.id, createdRoom.id, bob.profile.id);
    await expect(
      clientB.joinRoom(bob.profile.id, {
        roomCode: createdRoom.roomCode,
        privacyMode: 'show_name',
      })
    ).rejects.toThrow(/removed from this reading room/i);

    // Moderation report & admin resolution
    const report = await clientA.createReport(alice.profile.id, {
      targetType: 'room',
      targetId: createdRoom.id,
      reason: 'Test moderation report',
    });
    const resolved = await clientA.resolveReport(DEMO_ADMIN_ID, report.id, {
      status: 'resolved',
      resolutionNote: 'Archived room',
      action: 'archive_room',
    });
    expect(resolved.status).toBe('resolved');

    unsubA();
    unsubB();
  });

  it('renders ReadingRoomsPage, opens a room, and shows Silent Together UI', async () => {
    window.history.pushState({}, '', '/rooms');
    render(<App />);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(
      await screen.findByRole('heading', { name: /Virtual Reading Rooms/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Quiet Morning Classics' })
    ).toBeInTheDocument();

    const enterLinks = screen.getAllByRole('link', { name: /Enter Room/i });
    await user.click(enterLinks[0]);

    await waitFor(() => {
      expect(screen.getByText(/Silent Reading Mode Active/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Shared timer countdown/i)).toBeInTheDocument();
    });
  });
});
