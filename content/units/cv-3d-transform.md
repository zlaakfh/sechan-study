## 좌표계 지도 — 3D가 2D가 되는 경로

로봇이 물체를 집으려면 점 하나가 **여러 좌표계**를 거쳐야 합니다.

```
월드(world) ──T_cw──▶ 카메라(camera) ──K──▶ 픽셀(pixel)
     ▲                    ▲
   로봇 베이스(base)     로봇 팔 end-effector
```

- **월드**: 지도·작업장의 기준. 모든 것이 이 안에 산다.
- **베이스**: 로봇 몸통. 월드에 대해 고정(또는 이동).
- **카메라**: 렌즈 중심. 물체가 여기서 보인다.
- **픽셀**: 이미지 평면. $Z$ 가 사라진 2D.

이 단원은 첨자를 이렇게 약속합니다. **$T_{AB}$ 는 B의 점을 A로 옮기는 변환**입니다. 따라서 $T_{cw}$ 는 월드 점을 카메라로(= extrinsic, world→camera), $T_{wc}=T_{cw}^{-1}$ 는 카메라 점을 월드로 옮깁니다. 그림의 화살표가 $T_{cw}$ 인 이유입니다.

한 점을 옮기는 변환은 **회전 + 이동**입니다. 3D에서 회전은 $3\times3$ 행렬, 이동은 벡터 하나. 이 둘을 한 번에 다루려고 **4×4 동차변환**을 씁니다.

$$T=\begin{bmatrix}R & t\\ 0^\top & 1\end{bmatrix}\in SE(3),\qquad \begin{bmatrix}P'\\1\end{bmatrix}=T\begin{bmatrix}P\\1\end{bmatrix}$$

> **왜 4×4인가** — 이동은 덧셈이라 행렬 곱으로 표현되지 않습니다. 차원을 하나 늘려 $w=1$ 을 붙이면 "회전 후 이동"이 **한 번의 곱**이 되어, 변환을 사슬처럼 곱해 쌓을 수 있습니다. `T_world_cam = T_world_base * T_base_cam` (오른쪽부터 적용).

<!--slide-->
## SE(3) — 합성과 역변환

여러 변환은 곱으로 합성합니다. **순서가 중요합니다.**

$$T_{AC}=T_{AB}\,T_{BC}$$

해석: "$C$ 의 점을 $B$ 로, 그다음 $A$ 로". 오른쪽부터 적용됩니다.

역변환은 회전이 직교라는 성질 덕분에 매우 간단합니다.

$$T^{-1}=\begin{bmatrix}R^\top & -R^\top t\\ 0^\top & 1\end{bmatrix}$$

**extrinsic과 카메라 중심의 관계** — $T_{cw}=[R|t]$ 가 월드→카메라 변환이면, 카메라 중심(카메라 원점의 월드 좌표) $C$ 는 $T_{cw}$ 로 $0$ 을 보낸 결과가 아니라 $T_{cw}^{-1}$ 로 $0$ 을 보낸 결과입니다.

$$C=T_{cw}^{-1}\cdot 0=-R^\top t$$

즉 **$T_{wc}$ (카메라→월드)의 이동 성분이 $C$** 입니다. 여기서 두 가지가 실무의 단골 실수입니다.

- extrinsic의 $t$ 는 **카메라 위치가 아닙니다**. $C$ 와 $t=-R\,C$ 를 혼동하면 좌표가 **회전된 오프셋만큼 어긋납니다**(거울 반사가 아니라 위치가 밀리는 것).
- $T^{-1}$ 의 이동 성분은 $-t$ 가 아니라 $-R^\top t$ 입니다.

> **검산 습관** — 변환을 만들었으면 "카메라 원점 $(0,0,0)$ 을 월드로 보내면 $C$ 가 나오는가"를 항상 확인하세요. $T_{cw}\cdot C = 0$ 이 되는지 보는 것이 가장 빠릅니다.

<!--slide-->
## 회전행렬 SO(3) — 9개 숫자, 3개 자유도

$$R^\top R=I,\qquad \det R=+1$$

이 두 조건이 9개 성분 중 6개를 묶어 버립니다. 남는 자유도는 3. 즉 회전행렬은 **중복 표현**이고, 그래서 최적화·보간이 까다롭습니다.

축별 기본 회전(오른손 좌표계, 반시계가 양수):

$$R_z(\psi)=\begin{bmatrix}\cos\psi&-\sin\psi&0\\ \sin\psi&\cos\psi&0\\0&0&1\end{bmatrix},\quad
R_y(\theta)=\begin{bmatrix}\cos\theta&0&\sin\theta\\0&1&0\\ -\sin\theta&0&\cos\theta\end{bmatrix},\quad
R_x(\phi)=\begin{bmatrix}1&0&0\\0&\cos\phi&-\sin\phi\\0&\sin\phi&\cos\phi\end{bmatrix}$$

**합성 관례를 정확히 읽기** — 같은 곱 $R=R_z(\psi)R_y(\theta)R_x(\phi)$ 도 두 가지로 해석됩니다.

- 열벡터에 곱하는 경우: 벡터에 **고정축 $x$ → $y$ → $z$ 순서**로 회전을 적용한 것과 같습니다(roll → pitch → yaw).
- **물체축(내재적) yaw → pitch → roll** 로 읽는 관례도 있으며, 이때는 같은 행렬이 나옵니다(intrinsic ZYX).

두 해석은 결과 행렬이 같지만, "어느 축 기준인지"를 말하지 않으면 반드시 틀립니다. 논문·라이브러리에서 `R = Rz*Ry*Rx` 를 보면 **extrinsic/intrinsic 표기**를 먼저 확인하세요.

> **능동 vs 수동** — "물체를 돌린다"(능동)와 "좌표계를 돌린다"(수동)는 서로 전치 관계입니다. 라이브러리 문서에서 어느 쪽인지 먼저 확인하세요.

<!--slide-->
## 오일러각과 짐벌락

오일러각은 사람이 읽기 좋습니다. yaw(좌우), pitch(상하), roll(기울기). 문제는 **순서 의존성**과 **특이점**입니다.

pitch가 ±90°에 가까워지면 **두 축(yaw 축과 roll 축)** 이 같은 방향으로 겹칩니다. 세 축이 아니라 두 축입니다. 서로 다른 (yaw, roll) 조합이 같은 자세를 만들고, 한 자유도가 사라집니다. 이것이 **짐벌락**입니다.

$$\theta=+\tfrac{\pi}{2}\;\Rightarrow\;\psi-\phi\text{ 만 결정}\qquad \theta=-\tfrac{\pi}{2}\;\Rightarrow\;\psi+\phi\text{ 만 결정}$$

즉 특이점에서는 yaw와 roll의 **합 또는 차**만 결정되고 각각은 결정되지 않습니다. 부호에 따라 합인지 차인지가 바뀝니다.

실무에서 이렇게 나타납니다.

- 자세 추정 필터가 특정 구간에서 갑자기 튄다
- 두 자세 사이 보간이 의도와 다른 경로로 돈다
- 로봇 팔이 특이점 근처에서 관절 속도가 폭발한다 — 이건 오일러각의 짐벌락이 아니라 **기구학 특이점**입니다. 원인과 해법이 다르므로 [자코비안과 특이점](#/u/rb-jacobian/slides) 단원과 구분해서 보세요.

해결은 **쿼터니언(또는 회전벡터, 회전행렬)** 입니다. 단, 사람이 보는 UI에서는 오일러각으로 보여주고 내부 계산은 쿼터니언으로 하는 것이 표준입니다.

> 시각화 탭에서 pitch를 90°까지 올려 보세요. 두 축이 겹치는 순간이 보입니다.

<!--slide-->
## 쿼터니언 — 4개 숫자로 회전을 다루기

$$q=(w,x,y,z),\qquad \|q\|=1$$
$$q=\Big(\cos\tfrac{\theta}{2},\ \sin\tfrac{\theta}{2}\,\hat{u}\Big)$$

축 $\hat u$ 둘레로 $\theta$ 만큼 회전. 벡터 회전은 $v' = q\,v\,q^{*}$ (해밀턴 곱).

- **합성**: $q_{AC}=q_{AB}\otimes q_{BC}$. 행렬 곱과 같은 순서 규칙.
- **정규화**: 곱을 반복하면 크기가 1에서 벗어납니다. 주기적으로 정규화하지 않으면 스케일이 섞입니다.
- **double cover**: $q$ 와 $-q$ 는 같은 회전입니다. 보간·비교 시 부호를 맞춰야 합니다.

**저장 순서가 라이브러리마다 다릅니다** — 실무 버그 1순위입니다.

| 어디서 | 메모리 순서 | 꺼낼 때 |
|---|---|---|
| 수학 표기 | $(w,x,y,z)$ | — |
| Eigen `Quaterniond` | 내부 $(w,x,y,z)$ | `.coeffs()` 는 $(x,y,z,w)$ 로 반환 |
| ROS `geometry_msgs/Quaternion` | $(x,y,z,w)$ | `.w` 가 뒤 |
| scipy `Rotation` | $(x,y,z,w)$ | `.as_quat()` |

경계를 넘을 때마다 **순서를 확인하고, 단위 테스트로 고정**하세요.

**slerp** — 두 자세 사이를 등각속도로 잇습니다.

$$\mathrm{slerp}(q_0,q_1,t)=\frac{\sin((1-t)\Omega)}{\sin\Omega}q_0+\frac{\sin(t\Omega)}{\sin\Omega}q_1,\quad \cos\Omega=q_0\cdot q_1$$

- $q_0\cdot q_1<0$ 이면 $q_1$ 을 $-q_1$ 로 뒤집어야 **짧은 쪽**으로 돕니다. 안 뒤집으면 360° 가까운 긴 경로로 회전합니다.
- $\Omega$ 가 아주 작으면 $\sin\Omega\approx 0$ 이라 나눗셈이 폭발합니다. 이때는 **lerp 후 정규화**로 대체합니다.

> **실무** — 쿼터니언을 오일러각으로 바꿀 때 `atan2` 분기와 $\mathrm{asin}$ 정의역($\pm1$ 클리핑)을 빠뜨리면 조용히 `nan` 이 납니다.

<!--slide-->
## 핀홀 카메라 — 3D를 픽셀로

카메라 좌표 $(X,Y,Z)$ 의 점은 이미지 평면에서 $Z$ 로 나눈 위치에 맺힙니다(닮은꼴 삼각형).

$$u=f_x\frac{X}{Z}+c_x,\qquad v=f_y\frac{Y}{Z}+c_y$$

행렬로 ($K$ 는 $3\times3$ 이므로 3차원 점에 곱합니다):

$$\begin{bmatrix}u\\v\\1\end{bmatrix}\sim K\begin{bmatrix}X\\Y\\Z\end{bmatrix}
=K\,[I\,|\,0]\begin{bmatrix}X\\Y\\Z\\1\end{bmatrix},\qquad
K=\begin{bmatrix}f_x&0&c_x\\0&f_y&c_y\\0&0&1\end{bmatrix}$$

- $f_x, f_y$: 픽셀 단위 초점거리. $\alpha = 2\arctan(w/2f_x)$ 가 수평 화각.
- $c_x, c_y$: 주점(광축이 이미지와 만나는 점). 해상도의 절반과 조금 다릅니다.
- $\sim$: 동차좌표라 스케일은 무시(마지막 성분으로 나눔) — **원근 나눗셈**입니다.

$Z$ 가 크면 물체가 작게, 작으면 크게 보입니다. $Z=0$ 은 정의되지 않으므로 코드에서 반드시 걸러야 합니다.

> **정규화 좌표** — $x=X/Z,\ y=Y/Z$ 로 두면 $K$ 없이 기하를 다룰 수 있습니다. 에피폴라 기하와 번들조정은 대부분 정규화 좌표에서 전개됩니다.

<!--slide-->
## 렌즈 왜곡과 캘리브레이션

실제 렌즈는 핀홀이 아닙니다. OpenCV의 표준 모델은 방사 왜곡 3개 + 접선 왜곡 2개입니다.

$$r^2=x^2+y^2$$
$$x_d=x(1+k_1r^2+k_2r^4+k_3r^6)+2p_1xy+p_2(r^2+2x^2)$$
$$y_d=y(1+k_1r^2+k_2r^4+k_3r^6)+p_1(r^2+2y^2)+2p_2xy$$

**부호와 이름** (여기가 자주 뒤바뀝니다):

| 계수 | 모양 | 이름 |
|---|---|---|
| $k_1<0$ | 가장자리가 중심 쪽으로 오므라듦 | **술통형(barrel)** |
| $k_1>0$ | 가장자리가 바깥으로 부풀어 오름 | **실패형/바늘꽂이형(pincushion)** |
| $p_1,p_2$ | 렌즈-센서 정렬 오차 | 접선 왜곡 |

"바늘구멍"은 핀홀(pinhole)이라 전혀 다른 말입니다. 영어 이름은 맞는데 한국어만 뒤바뀐 자료가 많으니 부호와 함께 외우세요.

- 광각 렌즈는 $k_3$ 까지, 어안은 별도 모델이 필요합니다.
- **캘리브레이션 절차**: 체커보드를 여러 자세로 촬영 → 코너 검출 → 최적화로 $K$, 왜곡, 각 뷰의 자세를 동시에 추정. 재투영 오차(RMS)가 0.5px 이하면 양호합니다.

> **시각화 탭의 왜곡 슬라이더** — $k_1$ 을 음수에서 양수로 움직여 보세요. 격자가 오므라들면 술통형, 부풀면 실패형입니다. $k_2$ 를 키우면 바깥쪽이 더 크게 휘어 $k_1$ 과 반대 방향으로 작용하는 것도 볼 수 있습니다.

<!--slide-->
## Extrinsic과 좌표계 관례 — 여기서 제일 많이 틀린다

**OpenCV 카메라**: $x$ 오른쪽, $y$ 아래, $z$ 앞(광축). 이미지의 $u,v$ 와 방향이 같습니다.

**ROS REP-103**: $x$ 앞, $y$ 왼쪽, $z$ 위. 로봇 몸체 기준.

**광학 프레임(optical frame)**: ROS에서 카메라를 쓸 때는 `base_link`(x forward)와 `camera_optical`(z forward) 사이 변환이 필요합니다.

$$R_{x\to z}=\begin{bmatrix}0&-1&0\\0&0&-1\\1&0&0\end{bmatrix}$$

행렬을 벡터에 곱해서 방향을 확인합니다. **ROS 몸체 $(x,y,z)$ 를 optical로 옮기면 $(-y,\,-z,\,x)$** 입니다. 반대로 **optical $(x,y,z)$ 는 몸체 $(z,\,-x,\,-y)$** 가 됩니다.($R_{x\to z}$ 의 역은 전치이므로 성분을 읽을 때 순서가 바뀝니다.)

**Extrinsic** $[R|t]$ 는 월드→카메라($T_{cw}$) 변환입니다. 반대 방향(카메라→월드)이 필요하면 역변환을 씁니다.

**ROS `tf`는 방향이 반대입니다** — `tf` 의 `T_parent_child` 는 **child 좌표의 점을 parent로** 옮기는 변환입니다. 즉 `camera_link` → `base_link` 를 얻으려면 `lookupTransform("base_link", "camera_link", ...)` 이고, OpenCV extrinsic(월드→카메라)과 부호·방향이 반대입니다. 지게차처럼 tf 트리가 깊은 시스템에서는 **어느 프레임의 점을 어느 프레임으로** 보내는지 매번 적어 두세요.

> **디버깅 팁** — 축을 하나씩 움직여 보세요. 카메라를 오른쪽으로 옮겼을 때 물체가 이미지에서 왼쪽으로 가야 정상입니다. 반대면 부호나 축이 뒤집힌 것입니다.

<!--slide-->
## 역투영 — 픽셀에서 3D로

깊이 $Z$ 를 알고 있으면 핀홀 식을 뒤집기만 하면 됩니다.

$$X=(u-c_x)\frac{Z}{f_x},\qquad Y=(v-c_y)\frac{Z}{f_y},\qquad Z=Z$$

깊이가 없으면 방향(ray)만 알 수 있습니다. extrinsic $T_{cw}=[R|t]$ 의 회전 $R$ 을 쓰면, 픽셀 $p=[u,v,1]^\top$ 의 **월드 방향**은

$$\mathbf{d}=R^\top K^{-1}p,\qquad P=C+\lambda\,\mathbf{d}$$

입니다. $R$ 은 월드→카메라 회전이므로, 카메라 좌표의 방향 $K^{-1}p$ 에 $R^\top$ 를 곱해야 월드로 돌아옵니다. $R$ 을 그대로 곱하면 카메라 좌표계에 머뭅니다.

- **스테레오·구조광(삼각측량)**: $Z=\dfrac{f_x\,b}{d}$ ($b$ 기선, $d$ 시차). 시차 1px 오차가 깊이 오차를 $Z^2$ 에 비례해 키웁니다.
- **ToF·라이다**: 깊이를 직접 재므로 오차 구조가 다릅니다. 거리 제곱 법칙을 그대로 적용하면 안 됩니다(보통 거리·반사율·SNR에 따라 증가).
- **RGB-D**: 센서 깊이 + 정렬(align) 필요. 깊이 경계에서 hole과 튐이 생깁니다.
- **평면 가정**: 바닥 평면을 알고 있으면 ray와 평면의 교점으로 3D를 얻습니다.

> **중요** — "$Z^2$" 법칙은 **삼각측량(스테레오·구조광)에만** 해당합니다. 5m에서 1cm 오차가 10m에서 4cm가 되는 것은 스테레오 기준입니다. 라이다는 거의 일정한 cm 오차를 유지하는 대신 반사율·비 오는 날에 약해집니다.

<!--slide-->
## 실무 체크리스트와 코드

배포 전에 이 순서로 확인하면 대부분의 좌표 버그를 잡습니다.

1. **단위**: m인가 mm인가 (CAD는 mm, ROS는 m)
2. **관례**: 능동/수동 회전, 행벡터/열벡터, yaw-pitch-roll 순서
3. **방향**: `world→cam` 인가 `cam→world` 인가, tf의 parent/child는 어느 쪽인가
4. **쿼터니언 순서**: `wxyz` 인가 `xyzw` 인가
5. **타임스탬프**: 카메라·라이다·IMU 동기화(PTP/gPTP, 최대 지연 확인)
6. **검산**: 알려진 점(체커보드 코너)을 넣어 재투영 오차 확인
7. **hand-eye**: $AX=XB$ 풀이 후 실제 그리퍼로 집어 보기

```cpp title="transform_eigen.cpp — 변환 합성·투영·역투영"
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <iostream>

int main() {
    // extrinsic T_cw = [R|t] : 월드 점을 카메라로 (world -> camera)
    Eigen::Quaterniond q =
        Eigen::AngleAxisd(30.0 * M_PI / 180.0, Eigen::Vector3d::UnitZ()) *
        Eigen::AngleAxisd(-10.0 * M_PI / 180.0, Eigen::Vector3d::UnitY()) *
        Eigen::AngleAxisd(5.0 * M_PI / 180.0, Eigen::Vector3d::UnitX());
    Eigen::Matrix3d R = q.toRotationMatrix();
    Eigen::Vector3d t(0.0, 0.0, 1.5);
    // 주의: t는 카메라 위치가 아니다. 카메라 중심 C = -R^T t

    Eigen::Vector3d Pw(0.1, 0.05, 0.2);          // 화면 안에 들어오는 점
    Eigen::Vector3d Pc = R * Pw + t;             // 월드 -> 카메라
    std::cout << "camera: " << Pc.transpose() << "\n";   // 0.0385 0.0596 1.7179

    double fx = 615.0, fy = 615.0, cx = 320.0, cy = 240.0;
    if (Pc.z() <= 1e-6) { std::cout << "behind camera\n"; return 0; }
    double u = fx * Pc.x() / Pc.z() + cx;
    double v = fy * Pc.y() / Pc.z() + cy;
    std::cout << "pixel: " << u << ", " << v << "\n";    // 333.8, 261.3

    // 카메라 중심(월드) = -R^T t  (= T_wc의 이동 성분)
    Eigen::Vector3d C = -R.transpose() * t;
    std::cout << "camera center: " << C.transpose() << "\n";  // -0.260 -0.129 -1.472

    // 역투영: 깊이 Z를 알 때
    double X = (u - cx) * Pc.z() / fx;
    double Y = (v - cy) * Pc.z() / fy;
    std::cout << "backproject: " << X << ", " << Y << ", " << Pc.z() << "\n";
}
```

```python title="project.py — numpy로 같은 계산 + ray 역투영"
import numpy as np

def rot_z(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot_y(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rot_x(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

# extrinsic T_cw = [R|t] (world -> camera)
R = rot_z(np.radians(30)) @ rot_y(np.radians(-10)) @ rot_x(np.radians(5))
t = np.array([0.0, 0.0, 1.5])
K = np.array([[615., 0., 320.], [0., 615., 240.], [0., 0., 1.]])

Pw = np.array([0.1, 0.05, 0.2])
Pc = R @ Pw + t
u, v = (K @ Pc)[:2] / Pc[2]
print("camera:", Pc.round(4), "pixel:", round(u, 1), round(v, 1))   # 333.8 261.3

# 깊이 Z를 알 때 역투영
X = (u - K[0, 2]) * Pc[2] / K[0, 0]
Y = (v - K[1, 2]) * Pc[2] / K[1, 1]
print("backproject:", round(X, 4), round(Y, 4), round(Pc[2], 4))   # 0.1 0.05 1.7179

# 깊이가 없을 때: 픽셀 -> 월드 방향(ray)
p = np.array([u, v, 1.0])
d = R.T @ np.linalg.inv(K) @ p          # R을 그대로 곱하면 카메라 좌표에 머뭅니다
d /= np.linalg.norm(d)
print("ray direction (world):", d.round(4))


def distort(x, y, k1, k2):
    """정규화 좌표에 방사 왜곡 적용 (k1<0 술통형, k1>0 실패형)"""
    r2 = x * x + y * y
    f = 1 + k1 * r2 + k2 * r2 * r2
    return x * f, y * f
```

> **과제** — ① 코드의 출력이 위 주석과 같은지 확인하세요. ② `Pw` 를 $Z$ 축으로 조금씩 옮겨 픽셀이 화면(640×480)을 벗어나는 지점을 찾아보세요. ③ 시각화 탭에서 yaw 30°, pitch −10°로 맞추고 픽셀을 비교해 보세요. ④ `distort()` 에 $k_1=-0.3$ 과 $+0.3$ 을 넣고 격자 모양이 어떻게 달라지는지 확인하세요.
