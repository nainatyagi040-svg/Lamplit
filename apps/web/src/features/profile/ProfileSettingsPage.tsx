import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { getDataClient } from '@/lib/data';
import {
  profileUpdateSchema,
  type PresencePrivacy,
  type ReaderTheme,
} from '@/types/domain';

type ProfileFormValues = z.infer<typeof profileUpdateSchema>;

export function ProfileSettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const dataClient = getDataClient();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      displayName: profile?.displayName ?? '',
      bio: profile?.bio ?? '',
      institution: profile?.institution ?? '',
      presencePrivacy: profile?.presencePrivacy ?? 'show_name',
      readerPrefs: profile?.readerPrefs ?? { fontSize: 18, lineHeight: 1.7, theme: 'light' },
    },
  });

  const currentPrivacy = watch('presencePrivacy');
  const currentReaderTheme = watch('readerPrefs.theme');

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profile) return;
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      await dataClient.updateProfile(profile.id, values);
      await refreshProfile();
      setSavedNotice('Profile and preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Button asChild variant="ghost" size="sm">
        <Link to="/#dashboard">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Workspace</span>
        </Link>
      </Button>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your student profile, room presence privacy, and default reader typography.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Student Profile</CardTitle>
              <CardDescription>{profile?.email}</CardDescription>
            </div>
            <Badge variant="outline" className="uppercase">
              {profile?.role}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {savedNotice && (
              <Alert>
                <AlertDescription>{savedNotice}</AlertDescription>
              </Alert>
            )}
            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="displayName">Display Name</Label>
              <Input id="displayName" {...register('displayName')} />
              {errors.displayName && (
                <p className="text-xs text-destructive">{errors.displayName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="institution">Institution / Exam Focus</Label>
              <Input id="institution" {...register('institution')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio</Label>
              <Textarea id="bio" rows={3} {...register('bio')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="presencePrivacy">Default Room Presence Privacy</Label>
              <select
                id="presencePrivacy"
                value={currentPrivacy}
                onChange={(e) => setValue('presencePrivacy', e.target.value as PresencePrivacy)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="show_name">Show my name</option>
                <option value="anonymous">Join as Anonymous Reader</option>
                <option value="hidden">Hidden (count only)</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 pt-2 border-t">
              <div className="space-y-1.5">
                <Label htmlFor="fontSize">Reader Font Size (px)</Label>
                <Input
                  id="fontSize"
                  type="number"
                  min={14}
                  max={28}
                  {...register('readerPrefs.fontSize', { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lineHeight">Line Spacing</Label>
                <Input
                  id="lineHeight"
                  type="number"
                  step="0.05"
                  min={1.3}
                  max={2.2}
                  {...register('readerPrefs.lineHeight', { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="readerTheme">Default Reader Theme</Label>
                <select
                  id="readerTheme"
                  value={currentReaderTheme}
                  onChange={(e) => setValue('readerPrefs.theme', e.target.value as ReaderTheme)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="light">Light</option>
                  <option value="sepia">Sepia</option>
                  <option value="night">Night</option>
                </select>
              </div>
            </div>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
