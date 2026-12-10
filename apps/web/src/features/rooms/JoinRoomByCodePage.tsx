import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';

export function JoinRoomByCodePage() {
  const { code = '' } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const dataClient = getDataClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || !code) return;
    let active = true;
    dataClient
      .joinRoom(profile.id, {
        roomCode: code,
        privacyMode: profile.presencePrivacy,
      })
      .then(({ room }) => {
        if (active) navigate(`/rooms/${room.id}`, { replace: true });
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to join room via invite link.');
        }
      });
    return () => {
      active = false;
    };
  }, [code, dataClient, navigate, profile]);

  if (errorMsg) {
    return (
      <Card className="max-w-md mx-auto mt-10">
        <CardHeader>
          <CardTitle>Unable to Join Room</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
          <Button asChild variant="outline">
            <Link to="/rooms">Back to Reading Rooms</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <p className="text-sm text-muted-foreground">Joining room {code}...</p>;
}
