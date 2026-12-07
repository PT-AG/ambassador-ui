/**
 * Shared formatting helpers for Finance Purchasing Disposition lists.
 */
export function formatDispositionStatus(data) {
    if (!data) return "BELUM DISETUJUI";
    if (data.ReasonRejected) {
        return data.RejectedStage
            ? `DITOLAK oleh ${data.RejectedStage} dengan alasan: ${data.ReasonRejected}`
            : `DITOLAK dengan alasan: ${data.ReasonRejected}`;
    }
    if (data.IsApprovedDirector) return "SUDAH DISETUJUI DIREKTUR KEUANGAN";
    if (data.IsApprovedBudget2) return "SUDAH DISETUJUI MANAGER KEUANGAN";
    if (data.IsApprovedBudget1) return "SUDAH DISETUJUI ANGGARAN";
    if (data.IsApprovedVerification) return "SUDAH DISETUJUI VERIFIKASI";
    return "BELUM DISETUJUI";
}

export function formatDispositionRow(data) {
    if (data && data.ReasonRejected) return { classes: "danger" };
    if (data && data.IsApprovedDirector) return { classes: "success" };
    return {};
}

export function formatUniqueEpoHtml(items) {
    const epoList = (items || []).map(item => `<li>${item.EPONo}</li>`);
    const unique = epoList.filter((item, idx) => epoList.indexOf(item) === idx);
    return `<ul>${unique.join("")}</ul>`;
}
