import { useEffect, useState } from 'react';
import { clientProfileSchema } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { uploadAvatar } from '@/lib/geolocation';

export function ClientProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase.from('clients').select('*').eq('user_id', user.id).single().then(({ data }) => {
      if (data) {
        setName(data.name);
        setPhone(data.phone ?? '');
        setPhotoUrl(data.photo_url);
      }
    });
  }, [user]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const url = await uploadAvatar(user.id, file);
    setPhotoUrl(url);
    await supabase.from('clients').update({ photo_url: url }).eq('user_id', user.id);
    await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
    refreshProfile();
  };

  const handleSave = async () => {
    if (!user) return;
    const parsed = clientProfileSchema.safeParse({ name, phone });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }
    await supabase.from('clients').update({ name, phone }).eq('user_id', user.id);
    await supabase.from('profiles').update({ full_name: name }).eq('id', user.id);
    setMessage('Perfil atualizado!');
    refreshProfile();
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Meu perfil</h1>
      <Card className="card-glass">
        <CardHeader><CardTitle>Dados pessoais</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Foto</Label>
            <Input type="file" accept="image/*" className="mt-1" onChange={handlePhoto} />
            {photoUrl && <img src={photoUrl} alt="Avatar" className="mt-2 h-20 w-20 rounded-full object-cover" />}
          </div>
          <div><Label>Nome</Label><Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label>Telefone</Label><Input className="mt-1" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {message && <p className="text-sm text-primary">{message}</p>}
          <Button onClick={handleSave} className="w-full">Salvar</Button>
        </CardContent>
      </Card>
    </div>
  );
}
