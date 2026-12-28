import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  getStandaloneSignInUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  fetchAccountProfile,
  requestColoringPage,
  type AccountProfile,
} from './lib/api';
import {
  base64ToBlob,
  createPrintablePdfFileFromDataUrl,
  shareOrOpenPdfFile,
} from './lib/printProcessor';
import {
  deleteLocalPage,
  listLocalPagesByOwner,
  saveLocalPage,
  type StoredPageBlob,
} from './lib/galleryDb';
import type {
  BorderStyleId,
  ComplexityId,
  PageFormatId,
  ResolutionId,
  StyleId,
} from './lib/styles';
import { Header } from './components/Header';
import { StylePicker } from './components/StylePicker';
import {
  PromptComposer,
  type ReferenceImagePayload,
} from './components/PromptComposer';
import {
  PagePreviewStudio,
  type ActivePage,
} from './components/PagePreviewStudio';
import { PrintSheet } from './components/PrintSheet';
import { GalleryDrawer, type GalleryItem } from './components/GalleryDrawer';
import { AdminAllowlistModal } from './components/AdminAllowlistModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [standaloneUrl, setStandaloneUrl] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Composer state
  const [styleId, setStyleId] = useState<StyleId>('classic-book');
  const [prompt, setPrompt] = useState('');
  const [pageFormat, setPageFormat] = useState<PageFormatId>('letter-portrait');
  const [complexity, setComplexity] = useState<ComplexityId>('medium');
  const [resolution, setResolution] = useState<ResolutionId>('1K');
  const [referenceImage, setReferenceImage] = useState<ReferenceImagePayload | null>(null);

  // Print finishing state
  const [bwCleanup, setBwCleanup] = useState(true);
  const [threshold, setThreshold] = useState(208);
  const [borderStyle, setBorderStyle] = useState<BorderStyleId>('single');
  const [pageTitle, setPageTitle] = useState('');

  // Studio output & error state
  const [activePage, setActivePage] = useState<ActivePage | null>(null);
  const [printImageUrl, setPrintImageUrl] = useState<string | null>(null);
  const [printFallbackVisible, setPrintFallbackVisible] = useState(false);
  const printFallbackTimerRef = useRef<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    setPrintFallbackVisible(false);
    if (printFallbackTimerRef.current !== null) {
      window.clearTimeout(printFallbackTimerRef.current);
      printFallbackTimerRef.current = null;
    }
    return () => {
      if (printFallbackTimerRef.current !== null) {
        window.clearTimeout(printFallbackTimerRef.current);
        printFallbackTimerRef.current = null;
      }
    };
  }, [activePage?.id]);

  // Gallery & Admin modals
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [remoteHistory, setRemoteHistory] = useState<GalleryItem[]>([]);
  const [localBlobs, setLocalBlobs] = useState<StoredPageBlob[]>([]);
  const blobUrlsRef = useRef<Map<string, string>>(new Map());

  // Track online/offline status & PWA install prompt
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  // Clean up object URLs on unmount
  useEffect(() => {
    const map = blobUrlsRef.current;
    return () => {
      map.forEach((url) => URL.revokeObjectURL(url));
      map.clear();
    };
  }, []);

  const refreshLocalPages = useCallback(async (uid: string) => {
    try {
      const rows = await listLocalPagesByOwner(uid);
      setLocalBlobs(rows);
    } catch (err) {
      console.warn('Could not read local saved pages:', err);
    }
  }, []);

  // Auth listener + scoped Firestore generations listener
  useEffect(() => {
    let unsubHistory: Unsubscribe | null = null;
    let authEpoch = 0;
    let unmounted = false;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      const currentEpoch = ++authEpoch;
      unsubHistory?.();
      unsubHistory = null;
      setUser(nextUser);
      setAuthError(null);
      setStandaloneUrl(null);

      if (!nextUser) {
        setProfile(null);
        setRemoteHistory([]);
        setLocalBlobs([]);
        setAdminOpen(false);
        return;
      }

      void refreshLocalPages(nextUser.uid);

      const q = query(
        collection(db, 'generations'),
        where('ownerId', '==', nextUser.uid)
      );
      unsubHistory = onSnapshot(
        q,
        (snap) => {
          const rows: GalleryItem[] = snap.docs.map((d) => {
            const data = d.data() || {};
            const created =
              data.createdAt && typeof data.createdAt.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : '';
            return {
              id: d.id,
              prompt: typeof data.prompt === 'string' ? data.prompt : '',
              styleId: typeof data.styleId === 'string' ? data.styleId : 'classic-book',
              pageFormat: typeof data.pageFormat === 'string' ? data.pageFormat : 'letter-portrait',
              resolution: typeof data.resolution === 'string' ? data.resolution : '2K',
              complexity: typeof data.complexity === 'string' ? data.complexity : 'medium',
              hasReferenceImage: Boolean(data.hasReferenceImage),
              createdAt: created,
            };
          });
          setRemoteHistory(rows);
        },
        (err) => {
          if (err.code === 'failed-precondition') {
            console.warn('Firestore history index pending:', err.message);
            return;
          }
          handleFirestoreError(err, OperationType.LIST, 'generations');
        }
      );

      try {
        const acct = await fetchAccountProfile();
        if (!unmounted && authEpoch === currentEpoch && auth.currentUser?.uid === nextUser.uid) {
          setProfile(acct);
        }
      } catch (err) {
        console.warn('Could not load account profile:', err);
        if (!unmounted && authEpoch === currentEpoch) {
          setProfile(null);
        }
      }
    });

    return () => {
      unmounted = true;
      authEpoch += 1;
      unsubHistory?.();
      unsubAuth();
    };
  }, [refreshLocalPages]);

  // Merge local IndexedDB blobs with Firestore metadata
  const mergedGallery: GalleryItem[] = (() => {
    const localMap = new Map<string, StoredPageBlob>();
    for (const item of localBlobs) {
      localMap.set(item.id, item);
      if (!blobUrlsRef.current.has(item.id) && item.blob instanceof Blob) {
        blobUrlsRef.current.set(item.id, URL.createObjectURL(item.blob));
      }
    }

    const seen = new Set<string>();
    const combined: GalleryItem[] = [];

    for (const remote of remoteHistory) {
      seen.add(remote.id);
      combined.push({
        ...remote,
        localUrl: localMap.has(remote.id) ? blobUrlsRef.current.get(remote.id) : undefined,
      });
    }

    for (const local of localBlobs) {
      if (!seen.has(local.id)) {
        combined.push({
          id: local.id,
          prompt: local.prompt,
          styleId: local.styleId,
          pageFormat: local.pageFormat,
          resolution: local.resolution,
          complexity: local.complexity,
          hasReferenceImage: local.hasReferenceImage,
          createdAt: local.createdAt,
          localUrl: blobUrlsRef.current.get(local.id),
        });
      }
    }

    combined.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return combined;
  })();

  const handleSignIn = async (): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    setStandaloneUrl(null);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        if (result.errorMessage) setAuthError(result.errorMessage);
        if (result.needsExternalBrowser || isEmbeddedPreview()) {
          setStandaloneUrl(getStandaloneSignInUrl());
        }
        return false;
      }
      return true;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleGenerate = async () => {
    setErrorBanner(null);

    let currentUser = auth.currentUser;
    if (!currentUser) {
      const ok = await handleSignIn();
      if (!ok) return;
      currentUser = auth.currentUser;
      if (!currentUser) return;
      try {
        const acct = await fetchAccountProfile();
        setProfile(acct);
        if (!acct.allowed) {
          setErrorBanner(
            `Your Google account (${acct.email}) is not yet on the approved access list.`
          );
          return;
        }
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Unable to verify account access.');
        return;
      }
    }

    const trimmed = prompt.trim();
    if (!trimmed && !referenceImage) {
      setErrorBanner('Enter a description or upload a reference image first.');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await requestColoringPage({
        prompt: trimmed,
        styleId,
        pageFormat,
        complexity,
        resolution,
        referenceImage: referenceImage
          ? { mimeType: referenceImage.mimeType, data: referenceImage.data }
          : null,
      });

      const blob = base64ToBlob(result.imageBase64, result.mimeType);
      const localUrl = URL.createObjectURL(blob);
      blobUrlsRef.current.set(result.id, localUrl);

      setActivePage({
        id: result.id,
        sourceUrl: localUrl,
        prompt: result.prompt,
        styleId: result.styleId,
        pageFormat: result.pageFormat,
        resolution: result.resolution,
        complexity: result.complexity,
        createdAt: result.createdAt,
      });

      try {
        await saveLocalPage({
          id: result.id,
          ownerId: currentUser.uid,
          blob,
          mimeType: result.mimeType,
          prompt: result.prompt,
          styleId: result.styleId,
          pageFormat: result.pageFormat,
          resolution: result.resolution,
          complexity: result.complexity,
          hasReferenceImage: result.hasReferenceImage,
          createdAt: result.createdAt,
        });
        await refreshLocalPages(currentUser.uid);
      } catch (storageErr) {
        console.warn('Could not save generated page to offline gallery:', storageErr);
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : typeof err === 'object' &&
              err !== null &&
              'message' in err &&
              typeof (err as { message: unknown }).message === 'string'
            ? (err as { message: string }).message
            : 'Something went wrong while creating your page.';
      setErrorBanner(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    if (!activePage || !printImageUrl) return;
    setErrorBanner(null);
    setPrintFallbackVisible(false);

    if (printFallbackTimerRef.current !== null) {
      window.clearTimeout(printFallbackTimerRef.current);
      printFallbackTimerRef.current = null;
    }

    const prevScrollY = window.scrollY;
    let printStarted = false;
    const printMql = window.matchMedia?.('print');

    const cleanup = () => {
      if (printFallbackTimerRef.current !== null) {
        window.clearTimeout(printFallbackTimerRef.current);
        printFallbackTimerRef.current = null;
      }
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      printMql?.removeEventListener?.('change', onPrintMediaChange);
    };

    const markPrintStarted = () => {
      printStarted = true;
      if (printFallbackTimerRef.current !== null) {
        window.clearTimeout(printFallbackTimerRef.current);
        printFallbackTimerRef.current = null;
      }
      setPrintFallbackVisible(false);
    };

    const onBeforePrint = () => {
      markPrintStarted();
    };

    const onPrintMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        markPrintStarted();
      }
    };

    const onAfterPrint = () => {
      cleanup();
      window.scrollTo(0, prevScrollY);
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    printMql?.addEventListener?.('change', onPrintMediaChange);

    try {
      const t0 = performance.now();
      window.scrollTo(0, 0);
      window.print();
      if (performance.now() - t0 > 250) {
        markPrintStarted();
      }
    } catch (err) {
      cleanup();
      window.scrollTo(0, prevScrollY);
      setErrorBanner(err instanceof Error ? err.message : 'Could not open the print dialog.');
      return;
    }

    printFallbackTimerRef.current = window.setTimeout(() => {
      if (!printStarted) {
        window.scrollTo(0, prevScrollY);
        cleanup();
        setPrintFallbackVisible(true);
      }
    }, 1200);
  };

  const handleSharePrintPdf = () => {
    if (!activePage || !printImageUrl) return;
    setErrorBanner(null);
    try {
      const pdfFile = createPrintablePdfFileFromDataUrl(
        printImageUrl,
        pageFormat,
        pageTitle,
        activePage.prompt
      );
      void shareOrOpenPdfFile(pdfFile, pageTitle.trim() || 'Coloring Page')
        .then(() => setPrintFallbackVisible(false))
        .catch((err) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          setErrorBanner(err instanceof Error ? err.message : 'Could not share printable PDF.');
        });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not prepare printable PDF.');
    }
  };

  const handleUseAsReference = async (page: ActivePage) => {
    setErrorBanner(null);
    try {
      const res = await fetch(page.sourceUrl);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read page image.'));
        reader.readAsDataURL(blob);
      });
      const data = dataUrl.split(',')[1] || '';
      setReferenceImage({
        mimeType: blob.type || 'image/png',
        data,
        previewDataUrl: dataUrl,
        fileName: 'Previous coloring page',
      });
      setPrompt('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not load reference image.');
    }
  };

  const handleSelectGalleryItem = (item: GalleryItem) => {
    if (!item.localUrl) return;
    setPageFormat(item.pageFormat as PageFormatId);
    setStyleId(item.styleId as StyleId);
    setActivePage({
      id: item.id,
      sourceUrl: item.localUrl,
      prompt: item.prompt,
      styleId: item.styleId as StyleId,
      pageFormat: item.pageFormat as PageFormatId,
      resolution: item.resolution,
      complexity: item.complexity,
      createdAt: item.createdAt,
    });
  };

  const handleDeleteGalleryItem = async (item: GalleryItem) => {
    try {
      await deleteLocalPage(item.id);
      if (user) {
        await refreshLocalPages(user.uid);
        const existsInRemote = remoteHistory.some((r) => r.id === item.id);
        if (existsInRemote) {
          try {
            await deleteDoc(doc(db, 'generations', item.id));
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, `generations/${item.id}`);
          }
        }
      }
      if (activePage?.id === item.id) {
        setActivePage(null);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not delete saved page.');
    }
  };

  return (
    <>
      <div className="app-shell">
        <Header
          user={user}
          profile={profile}
          isOffline={isOffline}
          canInstall={Boolean(installPrompt)}
          galleryCount={mergedGallery.length}
          onInstall={handleInstallPwa}
          onOpenGallery={() => setGalleryOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          signingIn={signingIn}
        />

        <main className="studio-main">
          <div className="studio-hero">
            <h1 className="hero-title">Turn ideas &amp; photos into printable coloring pages.</h1>
            <p className="hero-subtitle">
              Choose an ink style, describe a scene or drop in a snapshot, and print a crisp flat
              2D sheet sized cleanly for your home printer.
            </p>
          </div>

          {errorBanner && (
            <div className="top-alert" role="alert">
              <span>{errorBanner}</span>
              <button
                type="button"
                className="alert-dismiss"
                onClick={() => setErrorBanner(null)}
                aria-label="Dismiss error"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="studio-grid">
            <div className="composer-column">
              <StylePicker selectedStyle={styleId} onSelectStyle={setStyleId} />
              <PromptComposer
                prompt={prompt}
                onPromptChange={setPrompt}
                styleId={styleId}
                pageFormat={pageFormat}
                onPageFormatChange={setPageFormat}
                complexity={complexity}
                onComplexityChange={setComplexity}
                resolution={resolution}
                onResolutionChange={setResolution}
                referenceImage={referenceImage}
                onReferenceImageChange={setReferenceImage}
                onGenerate={() => void handleGenerate()}
                isGenerating={isGenerating}
                isOffline={isOffline}
                isSignedIn={Boolean(user)}
                isAllowed={profile ? profile.allowed : null}
                authError={authError}
                standaloneUrl={standaloneUrl}
                onError={setErrorBanner}
              />
            </div>

            <PagePreviewStudio
              activePage={activePage}
              pageFormat={pageFormat}
              isGenerating={isGenerating}
              bwCleanup={bwCleanup}
              onBwCleanupChange={setBwCleanup}
              threshold={threshold}
              onThresholdChange={setThreshold}
              borderStyle={borderStyle}
              onBorderStyleChange={setBorderStyle}
              pageTitle={pageTitle}
              onPageTitleChange={setPageTitle}
              onPrint={handlePrint}
              onUseAsReference={(p) => void handleUseAsReference(p)}
              onPreviewRendered={setPrintImageUrl}
              printFallbackVisible={printFallbackVisible}
              onSharePrintPdf={handleSharePrintPdf}
              onDismissPrintFallback={() => setPrintFallbackVisible(false)}
              onError={setErrorBanner}
            />
          </div>
        </main>

        <footer className="studio-footer">
          <p>
            Ink &amp; Paper Studio · Designed for crisp black-on-white home printing. Installable
            for offline viewing &amp; reprinting.
          </p>
        </footer>
      </div>

      <GalleryDrawer
        open={galleryOpen}
        items={mergedGallery}
        onClose={() => setGalleryOpen(false)}
        onSelect={handleSelectGalleryItem}
        onDelete={(item) => void handleDeleteGalleryItem(item)}
      />

      <AdminAllowlistModal open={adminOpen} onClose={() => setAdminOpen(false)} />

      <PrintSheet printImageUrl={printImageUrl} pageFormat={pageFormat} />
    </>
  );
}
export default App;
