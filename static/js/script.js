function goNext() {
    window.location.href = "/dashboard";
}

const text = "A good traveler has no destination !!!";
let i = 0;

function typeEffect() {
    if (i < text.length) {
        document.getElementById("tagline").innerHTML += text.charAt(i);
        i++;
        setTimeout(typeEffect, 40);
    }
}

window.onload = typeEffect;
