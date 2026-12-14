import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Grid,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconDeviceFloppy, IconKey } from '@tabler/icons-react';

import { StatusBadge } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';

import { checkAdminSession } from '@/features/auth/auth-api';
import { useAuthStore } from '@/features/auth/auth-store';

import { updateAdmin, updateAdminPassword } from '../api/admins-api';

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Superadmin',
  admin: 'Admin',
  developer: 'Développeur',
};

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  suspended: 'Suspendu',
};

export function MyAccountPage() {
  const admin = useAuthStore((state) => state.admin);
  const token = useAuthStore((state) => state.token);
  const updateSessionAdmin = useAuthStore((state) => state.updateSessionAdmin);
  const [fullname, setFullname] = useState(admin?.fullname ?? '');
  const [email, setEmail] = useState(admin?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState(admin?.phoneNumber ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const profileQuery = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: async () => {
      const response = await checkAdminSession(token);
      if (!response.success || !response.admin) {
        throw new Error(response.message || 'Chargement du profil admin impossible.');
      }

      return response;
    },
    enabled: Boolean(token),
  });

  useEffect(() => {
    const currentAdmin = profileQuery.data?.admin ?? admin;
    if (!currentAdmin) return;

    setFullname(currentAdmin.fullname ?? '');
    setEmail(currentAdmin.email ?? '');
    setPhoneNumber(currentAdmin.phoneNumber ?? '');
  }, [admin, profileQuery.data?.admin]);

  const profileMutation = useMutation({
    mutationFn: async () => {
      const response = await updateAdmin(admin?._id ?? '', {
        fullname: fullname.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
      });

      if (!response.success || !response.admin) {
        throw new Error(response.message || 'Mise à jour du profil impossible.');
      }

      return response.admin;
    },
    onSuccess: (updatedAdmin) => {
      updateSessionAdmin(updatedAdmin);
      notifications.show({
        color: 'green',
        title: 'Profil mis à jour',
        message: 'Vos informations personnelles ont été enregistrées.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Échec de mise à jour',
        message: error instanceof Error ? error.message : 'Le profil n’a pas pu être mis à jour.',
      });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async () => {
      const response = await updateAdminPassword(admin?._id ?? '', {
        currentPassword,
        newPassword,
      });

      if (!response.success) {
        throw new Error(response.message || 'Changement de mot de passe impossible.');
      }

      return response;
    },
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notifications.show({
        color: 'green',
        title: 'Mot de passe mis à jour',
        message: 'Votre mot de passe a bien été changé.',
      });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Échec de mise à jour',
        message:
          error instanceof Error
            ? error.message
            : 'Le mot de passe n’a pas pu être modifié.',
      });
    },
  });

  const currentAdmin = profileQuery.data?.admin ?? admin;
  const passwordMismatch =
    Boolean(newPassword || confirmPassword) && newPassword !== confirmPassword;

  const status = currentAdmin?.status;

  return (
    <Stack gap="lg">
      <PageHeader title="Mon compte" context="Session admin" />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <SectionCard
              title="Informations personnelles"
              description="Champs modifiables pour votre propre compte admin."
            >
              <Stack>
                <TextInput
                  label="Nom complet"
                  value={fullname}
                  onChange={(event) => setFullname(event.currentTarget.value)}
                />
                <TextInput
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                />
                <TextInput
                  label="Téléphone"
                  value={phoneNumber}
                  onChange={(event) => setPhoneNumber(event.currentTarget.value)}
                />
                <Group justify="flex-end">
                  <Button
                    leftSection={<IconDeviceFloppy size={16} />}
                    onClick={() => profileMutation.mutate()}
                    loading={profileMutation.isPending || profileQuery.isLoading}
                    disabled={!admin?._id || !fullname.trim() || !email.trim() || !phoneNumber.trim()}
                  >
                    Enregistrer les informations
                  </Button>
                </Group>
              </Stack>
            </SectionCard>

            <SectionCard
              title="Changer le mot de passe"
              description="Cette action reste séparée du flux “mot de passe oublié”."
            >
              <Stack>
                {passwordMismatch ? (
                  <Alert icon={<IconAlertCircle size={16} />} color="red" variant="light">
                    La confirmation doit correspondre au nouveau mot de passe.
                  </Alert>
                ) : null}
                <PasswordInput
                  label="Mot de passe actuel"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.currentTarget.value)}
                />
                <PasswordInput
                  label="Nouveau mot de passe"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.currentTarget.value)}
                />
                <PasswordInput
                  label="Confirmer le nouveau mot de passe"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                />
                <Group justify="flex-end">
                  <Button
                    leftSection={<IconKey size={16} />}
                    onClick={() => passwordMutation.mutate()}
                    loading={passwordMutation.isPending}
                    disabled={
                      !admin?._id ||
                      !currentPassword ||
                      !newPassword ||
                      !confirmPassword ||
                      passwordMismatch
                    }
                  >
                    Changer le mot de passe
                  </Button>
                </Group>
              </Stack>
            </SectionCard>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <SectionCard title="Compte">
            <InfoList
              rows={[
                { label: 'Rôle', value: ROLE_LABELS[currentAdmin?.role ?? 'admin'] ?? currentAdmin?.role },
                {
                  label: 'Statut',
                  value: (
                    <StatusBadge tone={status === 'active' ? 'success' : status === 'suspended' ? 'error' : 'neutral'}>
                      {status ? STATUS_LABELS[status] ?? status : 'Inconnu'}
                    </StatusBadge>
                  ),
                },
                {
                  label: 'Vérification',
                  value: (
                    <StatusBadge tone={currentAdmin?.verified ? 'success' : 'warning'}>
                      {currentAdmin?.verified ? 'Vérifié' : 'En attente'}
                    </StatusBadge>
                  ),
                },
              ]}
            />
            <Text size="sm" c="dimmed" mt="md">
              Modifiez vos informations personnelles et gérez votre sécurité sans toucher au rôle ni au statut du compte.
            </Text>
          </SectionCard>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
