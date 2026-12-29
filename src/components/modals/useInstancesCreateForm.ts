import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  LoaderType,
  launcherActions,
  useLauncherStore,
  useT,
  resolveEffectiveLoaderVersion,
} from '../../store/launcherStore';
import { GameInstance } from '../../services/instanceService';
import {
  fetchLoaderVersionsForLoader,
  installLoader,
  resolveBaseMinecraftVersion,
} from '../../services/minecraftMetadataService';
import { getJavaVersionForMinecraft, ensureJava } from '../../services/javaService';
import type { InstanceIcon } from '../../utils/instanceIcon';
import {
  getFormInitialValues,
  buildInstancePayload,
  detectLoaderFromVersion,
} from './instancesCreateHelpers';

export interface UseInstancesCreateFormParams {
  availableVersions: string[];
  initialInstance?: GameInstance | null;
  onCancel: () => void;
  onSubmitSuccess?: () => void;
  t: ReturnType<typeof useT>;
}

export const useInstancesCreateForm = ({
  availableVersions: _availableVersions,
  initialInstance,
  onCancel,
  onSubmitSuccess,
  t,
}: UseInstancesCreateFormParams) => {
  const isEditing = Boolean(initialInstance);
  const initialValues = getFormInitialValues(initialInstance);

  const [formName, setFormName] = useState(initialValues.name);
  const [formMcVersion, setFormMcVersion] = useState(initialValues.mcVersion);
  const [formLoader, setFormLoader] = useState<LoaderType>(initialValues.loaderType);
  const [formLoaderVersion, setFormLoaderVersion] = useState(initialValues.loaderVersion);
  const [availableLoaderVersions, setAvailableLoaderVersions] = useState<string[]>([]);
  const [isLoadingLoaders, setIsLoadingLoaders] = useState(false);
  const [showBetaLoaders, setShowBetaLoaders] = useState(false);
  const [loaderInstallStatus, setLoaderInstallStatus] = useState<{
    loading: boolean;
    success?: boolean;
    message?: string;
  }>({ loading: false });
  const [formIcon, setFormIcon] = useState<InstanceIcon>(initialValues.icon);
  const [formMaxRam, setFormMaxRam] = useState(initialValues.maxRamGb);
  const globalMaxRamGb = useLauncherStore((s) => s.settings.maxRamGb);
  const [formWidth, setFormWidth] = useState(initialValues.resolutionWidth);
  const [formHeight, setFormHeight] = useState(initialValues.resolutionHeight);
  const [formFullscreen, setFormFullscreen] = useState(initialValues.fullscreen);
  const [showAdvancedRes, setShowAdvancedRes] = useState(initialValues.showAdvancedRes);
  const [formPreLaunch, setFormPreLaunch] = useState(initialValues.preLaunchCommand);
  const [formWrapper, setFormWrapper] = useState(initialValues.wrapperCommand);
  const [formPostExit, setFormPostExit] = useState(initialValues.postExitCommand);
  const [formEnvVars, setFormEnvVars] = useState(initialValues.environmentVariables);
  const [showAdvancedHooks, setShowAdvancedHooks] = useState(initialValues.showAdvancedHooks);

  const [prevInitialInstance, setPrevInitialInstance] = useState(initialInstance);
  if (initialInstance !== prevInitialInstance) {
    setPrevInitialInstance(initialInstance);
    if (initialInstance) {
      const vals = getFormInitialValues(initialInstance);
      setFormName(vals.name);
      setFormMcVersion(vals.mcVersion);
      setFormLoader(vals.loaderType);
      setFormLoaderVersion(vals.loaderVersion);
      setFormIcon(vals.icon);
      setFormMaxRam(vals.maxRamGb);
      setFormWidth(vals.resolutionWidth);
      setFormHeight(vals.resolutionHeight);
      setFormFullscreen(vals.fullscreen);
      setFormPreLaunch(vals.preLaunchCommand);
      setFormWrapper(vals.wrapperCommand);
      setFormPostExit(vals.postExitCommand);
      setFormEnvVars(vals.environmentVariables);
      if (vals.showAdvancedRes) {
        setShowAdvancedRes(true);
      }
      if (vals.showAdvancedHooks) {
        setShowAdvancedHooks(true);
      }
    }
  }

  useEffect(() => {
    if (formLoader === 'vanilla') {
      setAvailableLoaderVersions([]);
      setFormLoaderVersion('');
      return;
    }

    let isMounted = true;
    setIsLoadingLoaders(true);

    fetchLoaderVersionsForLoader(formLoader, formMcVersion, showBetaLoaders)
      .then((versions) => {
        if (!isMounted) return;
        setAvailableLoaderVersions(versions);
        setFormLoaderVersion((current) => {
          if (!current || !versions.includes(current)) {
            return (
              versions[0] ??
              resolveEffectiveLoaderVersion(formLoader, undefined, formMcVersion) ??
              ''
            );
          }
          return current;
        });
      })
      .catch((err) => {
        console.warn('Error fetching loader versions for instance:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingLoaders(false);
      });

    return () => {
      isMounted = false;
    };
  }, [formLoader, formMcVersion, showBetaLoaders]);

  const handleInstallLoaderNow = async () => {
    if (formLoader === 'vanilla' || !formLoaderVersion) return;
    setLoaderInstallStatus({
      loading: true,
      message: t.instances.installingLoader,
    });
    try {
      const cleanMc = resolveBaseMinecraftVersion(formMcVersion);
      let javaToUse = '';
      try {
        const requiredJava = getJavaVersionForMinecraft(cleanMc, formLoader);
        const home = await invoke<string | null>('get_home_dir');
        const runtimesDir = `${(home ?? 'C:/Users/Default').replace(/\\/g, '/')}/.crystaltides/runtimes`;
        javaToUse = await ensureJava(requiredJava, runtimesDir).catch(() => '');
      } catch (jErr) {
        console.warn('Java resolution warning:', jErr);
        javaToUse = '';
      }

      const home = await invoke<string | null>('get_home_dir');
      const launcherDir = `${(home ?? 'C:/Users/Default').replace(/\\/g, '/')}/.crystaltides`;

      const result = await installLoader(
        formLoader,
        formLoaderVersion,
        cleanMc,
        launcherDir,
        javaToUse,
      );

      setLoaderInstallStatus({
        loading: false,
        success: true,
        message: result || t.instances.loaderInstalledSuccess,
      });
    } catch (err: unknown) {
      console.error('installLoader failed with err:', err);
      const errorMsg = err instanceof Error ? err.message : String(err);
      setLoaderInstallStatus({
        loading: false,
        success: false,
        message: `Error: ${errorMsg}`,
      });
    }
  };

  const handleVersionChange = (val: string) => {
    setFormMcVersion(val);
    setFormLoader((current) => detectLoaderFromVersion(val, current));
  };

  const handlePresetSelect = (w: string, h: string) => {
    setFormWidth(w);
    setFormHeight(h);
    setFormFullscreen(false);
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = buildInstancePayload({
      formName,
      formMcVersion,
      formLoader,
      formLoaderVersion,
      formIcon,
      formMaxRam,
      formWidth,
      formHeight,
      formFullscreen,
      formPreLaunch,
      formWrapper,
      formPostExit,
      formEnvVars,
      initialInstance,
    });

    if (initialInstance) {
      launcherActions.updateInstanceData(initialInstance.id, payload);
      launcherActions.selectInstance(initialInstance.id);
      if (onSubmitSuccess) {
        onSubmitSuccess();
        return;
      }
    } else {
      launcherActions.createInstance(payload);
    }
    onCancel();
  };

  return {
    isEditing,
    formName,
    setFormName,
    formMcVersion,
    formLoader,
    setFormLoader,
    formLoaderVersion,
    setFormLoaderVersion,
    availableLoaderVersions,
    isLoadingLoaders,
    showBetaLoaders,
    setShowBetaLoaders,
    loaderInstallStatus,
    formIcon,
    setFormIcon,
    // Sin RAM propia se enseña la global, que es la que se usará; al guardar sigue sin propia
    formMaxRam: formMaxRam || String(globalMaxRamGb),
    setFormMaxRam,
    formWidth,
    setFormWidth,
    formHeight,
    setFormHeight,
    formFullscreen,
    setFormFullscreen,
    showAdvancedRes,
    setShowAdvancedRes,
    formPreLaunch,
    setFormPreLaunch,
    formWrapper,
    setFormWrapper,
    formPostExit,
    setFormPostExit,
    formEnvVars,
    setFormEnvVars,
    showAdvancedHooks,
    setShowAdvancedHooks,
    handleInstallLoaderNow,
    handleVersionChange,
    handlePresetSelect,
    handleSubmit,
  };
};
