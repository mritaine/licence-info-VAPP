#include "hexadecimal.h"
#include <string>
#include <cmath>

namespace hexadecimal {

int convert(std::string hexa){
    int interg =0;
    for (unsigned long i =1; i <= hexa.length(); i++){
        if (hexa[hexa.length()- i]>='0' && hexa[hexa.length()- i]<='9'){
            interg += (hexa[hexa.length()- i] - '0') * std::pow(16, i-1);
        }
        // possible de mettre à jour facilement en ajoutant les majuscules, mais inutile dans le cas présent
        else if (hexa[hexa.length()- i]>='a' && hexa[hexa.length()- i]<='f'){
            interg += (hexa[hexa.length()- i] -'a' + 10) * std::pow(16, i-1);
        }
        // pourrait présenter un conflit en cas de string comprenant un x au millieu ("122fx34"), il est possible de  vérifier le caractére précédent de la string par sécurité, mais c'est inutile dans l'exercice.
        else if (hexa[hexa.length()- i] == 'x'){
            return interg;
        }
        else{
            return 0;
        }
    }
    return interg;
}
} 
