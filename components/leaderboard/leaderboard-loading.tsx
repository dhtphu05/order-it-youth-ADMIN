import styles from "./leaderboard-loading.module.css";

export function LeaderboardLoading() {
  return (
    <div className={styles.loading}>
      <p role="status" className={styles.loadingMessage}>
        Đang tải bảng xếp hạng…
      </p>
      <div aria-hidden="true" className={styles.loadingPodium}>
        {[0, 1, 2].map((value) => (
          <div key={value}>
            <span />
            <i />
            <i />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className={styles.loadingSummary}>
        {[0, 1, 2].map((value) => (
          <span key={value} />
        ))}
      </div>
      <div aria-hidden="true" className={styles.loadingList}>
        {[0, 1, 2, 3, 4].map((value) => (
          <span key={value} />
        ))}
      </div>
    </div>
  );
}
